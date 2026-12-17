// Extrae un mensaje legible de cualquier error capturado (Supabase, Error, etc.)
// sin recurrir a `any`. Los errores de Supabase son objetos planos con `message`.
export function mensajeError(e: unknown, fallback = 'Error desconocido'): string {
  if (e instanceof Error) return e.message
  if (typeof e === 'string') return e
  if (e && typeof e === 'object' && 'message' in e) {
    const msg = (e as { message?: unknown }).message
    if (typeof msg === 'string') return msg
  }
  return fallback
}

// ─── Mismo UX de error para la API y para Supabase (WEB-004) ───────────────────
//
// Dónde se muestra cada error, venga de `ApiError` o de un error de Supabase/PostgREST:
//
//   'sesion'      401 / JWT vencido. El cliente API ya cerró la sesión: no hace falta toast.
//   'formulario'  Regla de negocio o validación (422 de la API, RAISE EXCEPTION P0001 o
//                 SQLSTATE propios HMxxx de plpgsql). Va junto al formulario, no en un toast.
//   'toast'       Todo lo demás (403, 404, 409, 5xx, red...).
export type DestinoError = 'sesion' | 'formulario' | 'toast'

const CODIGOS_SESION = new Set(['unauthorized', 'PGRST301', 'PGRST303'])
const CODIGOS_FORMULARIO = new Set([
  'business_rule',
  'vet_limite_gratuito',
  'vet_limite_membresia',
  'vet_dni_obligatorio',
  'P0001',
  '23505', // unique_violation: "ya existe"
  '23514', // check_violation
])

function statusDe(e: unknown): number | undefined {
  const s = (e as { status?: unknown } | null)?.status
  return typeof s === 'number' ? s : undefined
}

function codigoDe(e: unknown): string | undefined {
  const c = (e as { code?: unknown } | null)?.code
  return typeof c === 'string' ? c : undefined
}

export function destinoError(e: unknown): DestinoError {
  const status = statusDe(e)
  const code = codigoDe(e)
  if (status === 401 || (code && CODIGOS_SESION.has(code))) return 'sesion'
  if (status === 422 || (code && (CODIGOS_FORMULARIO.has(code) || /^HM\d{3}$/.test(code)))) return 'formulario'
  return 'toast'
}

/**
 * Muestra un error con el mismo criterio para los dos caminos y devuelve el mensaje.
 * - 'toast': lo empuja con `toast` (normalmente `pushToast` del toastStore).
 * - 'formulario': no lo empuja; el llamador lo pinta en el formulario con el texto devuelto.
 * - 'sesion': no muestra nada (la app ya está volviendo a /login).
 */
export function mostrarErrorApi(
  e: unknown,
  toast: (type: 'error', message: string) => void,
  fallback = 'Ocurrió un error. Probá de nuevo.',
): { mensaje: string; destino: DestinoError } {
  const destino = destinoError(e)
  const mensaje = destino === 'sesion' ? 'Tu sesión venció. Volvé a ingresar.' : mensajeError(e, fallback)
  if (destino === 'toast') toast('error', mensaje)
  return { mensaje, destino }
}

// Los dos topes de caballos propios de un vet, que `crear_caballo_veterinario`
// levanta con SQLSTATE distintos porque la salida de cada uno es distinta:
//
//   HM001 — plan gratuito lleno. Se le ofrece el checkout.
//   HM002 — membresía llena. Ya paga: se lo manda a soporte.
//
// Se mira el código y no el texto: los mensajes llevan los números adentro y
// cambian según el plan, así que engancharse a ellos es frágil.
function tieneCodigo(e: unknown, codigo: string): boolean {
  return (e as { code?: unknown } | null)?.code === codigo
}

/** Tope del plan gratuito: la salida es activar la membresía. */
export function esLimiteCaballosVet(e: unknown): boolean {
  if (tieneCodigo(e, 'HM001') || tieneCodigo(e, 'vet_limite_gratuito')) return true
  // Respaldo por si el error llega envuelto y pierde el código.
  return /límite de \d+ caballos propios del plan gratuito/.test(mensajeError(e, ''))
}

/** Tope de la membresía: no hay nada que vender, la salida es soporte. */
export function esLimiteMembresiaVet(e: unknown): boolean {
  if (tieneCodigo(e, 'HM002') || tieneCodigo(e, 'vet_limite_membresia')) return true
  return /límite de \d+ caballos propios que incluye la membresía/.test(mensajeError(e, ''))
}
