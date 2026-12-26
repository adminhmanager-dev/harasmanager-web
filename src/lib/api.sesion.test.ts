// WEB-004: un 401 de la API dispara el handler de sesión vencida; otros errores no.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./supabase', () => ({
  getSupabaseClient: () => ({
    auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) },
  }),
}))

function respuesta(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('cliente API ante 401', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('VITE_API_URL', 'http://api.test')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('401 ⇒ llama a onSesionExpirada y tira ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => respuesta(401, { detail: 'Token vencido', code: 'unauthorized' })))
    const { api, ApiError, onSesionExpirada } = await import('./api')
    const handler = vi.fn()
    onSesionExpirada(handler)

    await expect(api.get('/me')).rejects.toBeInstanceOf(ApiError)
    expect(handler).toHaveBeenCalledOnce()
  })

  it('403 ⇒ no cierra la sesión', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => respuesta(403, { detail: 'Sin permiso', code: 'forbidden' })))
    const { api, onSesionExpirada } = await import('./api')
    const handler = vi.fn()
    onSesionExpirada(handler)

    await expect(api.get('/me')).rejects.toMatchObject({ status: 403, code: 'forbidden', detail: 'Sin permiso' })
    expect(handler).not.toHaveBeenCalled()
  })

  it('avisa el modo solo lectura con cada respuesta, también si es un error (WEB-064)', async () => {
    const { api, onSoloLectura } = await import('./api')
    const { mensajeError, MENSAJES } = await import('../utils/error')
    const handler = vi.fn()
    onSoloLectura(handler)
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"detail":"x","code":"solo_lectura"}', { status: 503, headers: { 'X-Solo-Lectura': '1' } })))
    const error = await api.post('/x').catch((e: unknown) => e)
    expect(mensajeError(error)).toBe(MENSAJES.mantenimiento)
    vi.stubGlobal('fetch', vi.fn(async () => respuesta(200, {})))
    await api.get('/x')
    expect(handler.mock.calls).toEqual([[true], [false]])
  })

  it('manda el token de Supabase como Bearer', async () => {
    const fetchMock = vi.fn(async () => respuesta(200, { id: 'u1' }))
    vi.stubGlobal('fetch', fetchMock)
    const { api } = await import('./api')

    await api.get('/me')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('http://api.test/api/v1/me')
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok')
  })
})

describe('código de soporte (WEB-060)', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('VITE_API_URL', 'http://api.test')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('es el X-Request-ID de la respuesta, no uno del cliente', async () => {
    const fetchMock = vi.fn(async () => {
      const r = respuesta(409, { detail: 'Ya existe', code: 'conflict' })
      r.headers.set('X-Request-ID', '0a1b2c3d4e5f60718293a4b5c6d7e8f9')
      return r
    })
    vi.stubGlobal('fetch', fetchMock)
    const { api } = await import('./api')

    await expect(api.get('/x', { headers: { 'X-Request-ID': 'del-cliente' } })).rejects.toMatchObject({
      requestId: '0a1b2c3d4e5f60718293a4b5c6d7e8f9',
    })
    await api.get('/x').catch(() => undefined)
    const [, init] = fetchMock.mock.calls[1] as unknown as [string, RequestInit]
    expect(new Headers(init.headers).has('X-Request-ID')).toBe(false)
  })

  it('sin header (API vieja o CORS sin exponerlo) no hay código', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => respuesta(500, { detail: 'x', code: 'internal' })))
    const { api } = await import('./api')
    await expect(api.get('/x')).rejects.toMatchObject({ requestId: null })
  })
})
