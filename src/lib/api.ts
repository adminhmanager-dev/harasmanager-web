/**
 * Cliente HTTP hacia harasmanager-api y feature flags por dominio (ADR-008 del repo api).
 *
 * - El token es el access token de Supabase Auth (el login no cambia).
 * - `usaApi(dominio)` decide, por service, si una operación va por la API o por Supabase.
 *   Vacío o sin VITE_API_URL ⇒ todo sigue por Supabase (estado inicial de producción).
 * - Los errores de la API llegan como `ApiError` con `status`, `code` y `detail`
 *   (formato uniforme del backend: `{"detail": "...", "code": "..."}`) y el `requestId` de la
 *   respuesta, que se le muestra al usuario como código de soporte (WEB-060).
 */
import { getSupabaseClient } from './supabase'

export type DominioApi =
  | 'catalogos'
  | 'sociedades'
  | 'caballos'
  | 'campos'
  | 'tags'
  | 'propietarios'
  | 'historial'
  | 'cria'
  | 'cria_transferencia' // slice vertical (WEB-010); se funde en `cria` en WEB-023
  | 'sanidad'
  | 'torneos'
  | 'alertas'
  | 'admin'
  | 'superadmin'
  | 'vet'
  | 'suscripcion'
  | 'legales'
  | 'archivos'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly detail: string
  /** `X-Request-ID` de la respuesta (lo genera el servidor): la clave de `/superadmin/trazas/{id}`. */
  readonly requestId: string | null

  constructor(status: number, code: string, detail: string, requestId: string | null = null) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.detail = detail
    this.requestId = requestId
  }
}

function leerDominios(valor: string | undefined): Set<string> {
  return new Set(
    (valor ?? '')
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean),
  )
}

const BASE_URL: string | undefined = import.meta.env.VITE_API_URL
const DOMINIOS = leerDominios(import.meta.env.VITE_API_DOMINIOS)

/** ¿Este dominio va por la API? Requiere VITE_API_URL y que el dominio esté en VITE_API_DOMINIOS. */
export function usaApi(dominio: DominioApi, override?: { baseUrl?: string; dominios?: Set<string> }): boolean {
  const base = override?.baseUrl ?? BASE_URL
  const set = override?.dominios ?? DOMINIOS
  return Boolean(base) && (set.has('*') || set.has(dominio))
}

async function tokenActual(): Promise<string | null> {
  const { data } = await getSupabaseClient().auth.getSession()
  return data.session?.access_token ?? null
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

// WEB-004: un 401 de la API = sesión vencida o revocada. Se cierra la sesión local y las rutas
// protegidas mandan a /login solas (ven `isAuthenticated = false`). El handler se registra en
// main.tsx para no acoplar el cliente HTTP al store de auth.
let alExpirarSesion: (() => void | Promise<void>) | null = null

export function onSesionExpirada(handler: (() => void | Promise<void>) | null): void {
  alExpirarSesion = handler
}

// WEB-064: mientras se mudan los datos la API lee pero no escribe, y lo dice en cada respuesta.
let alCambiarSoloLectura: ((activo: boolean) => void) | null = null

export function onSoloLectura(handler: ((activo: boolean) => void) | null): void {
  alCambiarSoloLectura = handler
}

// El plan gratuito de Render apaga la API tras 15 minutos sin uso y el primer pedido tarda cerca de un
// minuto. Se avisa solo si no hubo respuestas hace rato: un pedido lento con la API despierta no cuenta.
const INACTIVIDAD_MS = 10 * 60_000
const DEMORA_MS = 2_500
const ARRANQUE_MAX_MS = 90_000
const REINTENTO_MS = 3_000
let alDespertar: ((activo: boolean) => void) | null = null
let ultimaRespuesta: number | null = null
let pendientes = 0
let reloj: ReturnType<typeof setTimeout> | undefined
let arranque: Promise<boolean> | null = null

export function onApiDespertando(handler: ((activo: boolean) => void) | null): void {
  alDespertar = handler
}

function finDeEspera(): void {
  clearTimeout(reloj)
  reloj = undefined
  alDespertar?.(false)
}

/** Consulta `/health` hasta que conteste. Los pedidos que fallan juntos comparten la misma espera. */
function esperarArranque(): Promise<boolean> {
  arranque ??= (async () => {
    const limite = Date.now() + ARRANQUE_MAX_MS
    while (Date.now() < limite) {
      await new Promise((r) => setTimeout(r, REINTENTO_MS))
      try {
        await fetch(`${BASE_URL?.replace(/\/$/, '')}/api/v1/health`, {
          signal: AbortSignal.timeout(Math.max(1, limite - Date.now())),
        })
        return true
      } catch {
        /* sigue arrancando */
      }
    }
    return false
  })().finally(() => { arranque = null })
  return arranque
}

/**
 * Mientras arranca, el proxy de Render puede contestar sin headers de CORS: el navegador lo da como
 * error de red al instante. Se espera a que levante y se repite solo si es un GET: de una escritura no
 * se sabe si llegó, y repetirla podría duplicar datos.
 */
async function fetchTrasArranque(url: string, init: RequestInit, dormida: boolean): Promise<Response> {
  try {
    return await fetch(url, init)
  } catch (error) {
    const sinRed = typeof navigator !== 'undefined' && navigator.onLine === false
    if (!dormida || sinRed || !(error instanceof TypeError)) throw error
    alDespertar?.(true)
    const levanto = await esperarArranque()
    if (!levanto || init.method !== 'GET') throw error
    return fetch(url, init)
  }
}

async function fetchConAviso(url: string, init: RequestInit): Promise<Response> {
  pendientes++
  const dormida = ultimaRespuesta === null || Date.now() - ultimaRespuesta > INACTIVIDAD_MS
  if (dormida && reloj === undefined) reloj = setTimeout(() => alDespertar?.(true), DEMORA_MS)
  try {
    const res = await fetchTrasArranque(url, init, dormida)
    ultimaRespuesta = Date.now()
    finDeEspera() // una respuesta alcanza: ya está despierta
    return res
  } finally {
    pendientes--
    if (pendientes === 0) finDeEspera() // si fallaron todos, la pantalla muestra su error
  }
}

/** Hace el pedido y devuelve la respuesta cruda; si no es 2xx, tira `ApiError`. */
async function pedir(metodo: Metodo, path: string, body?: unknown, init?: RequestInit): Promise<Response> {
  if (!BASE_URL) throw new Error('VITE_API_URL no está configurada')
  const token = await tokenActual()
  const headers = new Headers(init?.headers)
  headers.set('Accept', 'application/json')
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const res = await fetchConAviso(`${BASE_URL.replace(/\/$/, '')}/api/v1${path}`, {
    ...init,
    method: metodo,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  alCambiarSoloLectura?.(res.headers.get('X-Solo-Lectura') === '1')

  if (!res.ok) {
    let code = 'http_error'
    let detail = res.statusText
    try {
      const data = (await res.json()) as { detail?: unknown; code?: string }
      if (typeof data.code === 'string') code = data.code
      if (typeof data.detail === 'string') detail = data.detail
      else if (data.detail) detail = JSON.stringify(data.detail) // errores de validación de FastAPI
    } catch {
      /* body no JSON */
    }
    if (res.status === 401 && alExpirarSesion) await alExpirarSesion()
    throw new ApiError(res.status, code, detail, res.headers.get('X-Request-ID'))
  }
  return res
}

async function request<T>(metodo: Metodo, path: string, body?: unknown, init?: RequestInit): Promise<T> {
  const res = await pedir(metodo, path, body, init)
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export const api = {
  get: <T>(path: string, init?: RequestInit) => request<T>('GET', path, undefined, init),
  post: <T>(path: string, body?: unknown, init?: RequestInit) => request<T>('POST', path, body, init),
  put: <T>(path: string, body?: unknown, init?: RequestInit) => request<T>('PUT', path, body, init),
  patch: <T>(path: string, body?: unknown, init?: RequestInit) => request<T>('PATCH', path, body, init),
  delete: <T>(path: string, init?: RequestInit) => request<T>('DELETE', path, undefined, init),
  /** Para respuestas que no son JSON (CSV). Va por acá y no por un link: necesita el token. */
  archivo: async (path: string): Promise<Blob> => (await pedir('GET', path)).blob(),
}

/** Solo para tests: permite inyectar la configuración sin tocar import.meta.env. */
export const _internals = { leerDominios }
