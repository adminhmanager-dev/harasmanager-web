// Mensajes para la persona que usa la app, no para quien la programa. Los errores técnicos
// (PostgREST, SQLSTATE de Postgres, red, 5xx) se traducen; los de negocio (RAISE EXCEPTION
// P0001, SQLSTATE propios HMxxx, `DomainError` de la API) ya vienen escritos para el usuario
// y se muestran tal cual.
export const MENSAJES = {
  red: 'No hay conexión con el servidor. Revisá tu internet y probá de nuevo.',
  sesion: 'Tu sesión venció. Volvé a ingresar.',
  permiso: 'No tenés permiso para hacer esto.',
  noEncontrado: 'No encontramos lo que buscabas. Puede que se haya borrado o que ya no tengas acceso.',
  noDisponible:
    'Esta función no está disponible por un problema del sistema, no por algo que hayas hecho. Si sigue pasando, avisá a soporte.',
  servidor: 'Hubo un problema en el servidor. Probá de nuevo en unos minutos.',
  mantenimiento: 'Estamos haciendo mantenimiento: por un rato no se pueden guardar cambios. Probá más tarde.',
  demora: 'La operación tardó demasiado. Probá de nuevo.',
  duplicado: 'Ya existe un registro con esos datos.',
  enUso: 'No se puede completar porque hay otros datos que dependen de este.',
  faltaDato: 'Falta completar un dato obligatorio.',
  datoInvalido: 'Algún dato no tiene un valor válido. Revisalo y probá de nuevo.',
  validacion: 'Hay datos del formulario que no son válidos. Revisalos y probá de nuevo.',
} as const

// SQLSTATE de Postgres y códigos de PostgREST → mensaje claro.
const POR_CODIGO: Record<string, string> = {
  PGRST301: MENSAJES.sesion,
  PGRST303: MENSAJES.sesion,
  PGRST202: MENSAJES.noDisponible, // función inexistente en el schema
  PGRST200: MENSAJES.noDisponible, // relación inexistente
  PGRST204: MENSAJES.noDisponible, // columna inexistente
  PGRST205: MENSAJES.noDisponible, // tabla inexistente
  '42883': MENSAJES.noDisponible, // undefined_function
  '42P01': MENSAJES.noDisponible, // undefined_table
  '42703': MENSAJES.noDisponible, // undefined_column
  PGRST116: MENSAJES.noEncontrado,
  '42501': MENSAJES.permiso,
  '57014': MENSAJES.demora,
  '23505': MENSAJES.duplicado,
  '23503': MENSAJES.enUso,
  '23502': MENSAJES.faltaDato,
  '23514': MENSAJES.datoInvalido,
  '22P02': MENSAJES.datoInvalido,
}

// Un código técnico que no está en la tabla: su texto es para desarrolladores.
function esCodigoTecnico(code: string): boolean {
  if (code === 'P0001' || /^HM\d{3}$/.test(code)) return false
  return code.startsWith('PGRST') || /^[0-9A-Z]{5}$/.test(code)
}

function esErrorDeRed(e: unknown): boolean {
  return e instanceof TypeError && /fetch|network|load failed/i.test(e.message)
}

function textoDe(e: unknown): string | undefined {
  if (e instanceof Error) return e.message
  if (typeof e === 'string') return e
  if (e && typeof e === 'object' && 'message' in e) {
    const msg = (e as { message?: unknown }).message
    if (typeof msg === 'string') return msg
  }
  return undefined
}

/**
 * Mensaje claro para mostrarle al usuario, venga de la API, de Supabase o de la red.
 * `fallback` describe qué se estaba haciendo ("No se pudieron cargar los caballos.") y se usa
 * cuando el error es técnico y no hay un mensaje mejor.
 */
export function mensajeError(e: unknown, fallback = 'Ocurrió un error. Probá de nuevo.'): string {
  if (esErrorDeRed(e)) return MENSAJES.red
  const status = statusDe(e)
  const code = codigoDe(e)
  if (status === 401) return MENSAJES.sesion
  if (code === 'solo_lectura') return MENSAJES.mantenimiento // 503 a propósito (WEB-064)
  if (status !== undefined && status >= 500) return MENSAJES.servidor
  if (status === 422 && code === 'http_error') return MENSAJES.validacion // validación de FastAPI (JSON)
  if (code && POR_CODIGO[code]) return POR_CODIGO[code]
  if (code && esCodigoTecnico(code)) return fallback
  return textoDe(e) || fallback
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

/**
 * Código de soporte de un error de la API (WEB-060): el `X-Request-ID` de la respuesta, con el que
 * un superadmin encuentra qué pasó. No hay si el request no llegó (red) ni por el camino Supabase:
 * PostgREST no pasa por la API y no deja traza.
 */
export function codigoSoporte(e: unknown): string | undefined {
  const id = (e as { requestId?: unknown } | null | undefined)?.requestId
  return typeof id === 'string' && id ? id : undefined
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
 * - 'toast': lo empuja con `toast` (normalmente `pushToast` del toastStore), con su código de
 *   soporte si vino de la API.
 * - 'formulario': no lo empuja; el llamador lo pinta en el formulario con el texto devuelto.
 * - 'sesion': no muestra nada (la app ya está volviendo a /login).
 */
export function mostrarErrorApi(
  e: unknown,
  toast: (type: 'error', message: string, codigo?: string) => void,
  fallback = 'Ocurrió un error. Probá de nuevo.',
): { mensaje: string; destino: DestinoError } {
  const destino = destinoError(e)
  const mensaje = destino === 'sesion' ? MENSAJES.sesion : mensajeError(e, fallback)
  if (destino === 'toast') {
    const codigo = codigoSoporte(e)
    if (codigo) toast('error', mensaje, codigo)
    else toast('error', mensaje)
  }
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
