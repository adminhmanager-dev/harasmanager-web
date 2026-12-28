// Aviso de que la API (plan gratuito de Render) está arrancando.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

vi.mock('./supabase', () => ({
  getSupabaseClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }) } }),
}))

const aviso = vi.fn()

/** Un fetch que contesta a los `ms`. */
function fetchEn(ms: number) {
  vi.stubGlobal('fetch', vi.fn(() => new Promise((ok) => {
    setTimeout(() => ok(new Response('{}')), ms)
  })))
}

async function cargarApi() {
  const { api, onApiDespertando } = await import('./api')
  onApiDespertando(aviso)
  return api
}

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers()
  vi.stubEnv('VITE_API_URL', 'http://api.test')
  aviso.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('si la primera respuesta demora, avisa y lo saca al llegar', async () => {
  const api = await cargarApi()
  fetchEn(50_000)
  const pedido = api.get('/x')
  await vi.advanceTimersByTimeAsync(3_000)
  expect(aviso.mock.lastCall).toEqual([true])
  await vi.advanceTimersByTimeAsync(50_000)
  await pedido
  expect(aviso.mock.lastCall).toEqual([false])
})

it('si contesta rápido no avisa nunca', async () => {
  const api = await cargarApi()
  fetchEn(300)
  const pedido = api.get('/x')
  await vi.advanceTimersByTimeAsync(10_000)
  await pedido
  expect(aviso).not.toHaveBeenCalledWith(true)
})

it('un pedido lento con la API despierta no avisa; tras un rato sin uso, sí', async () => {
  const api = await cargarApi()
  fetchEn(10)
  const primero = api.get('/x')
  await vi.advanceTimersByTimeAsync(10)
  await primero

  fetchEn(8_000)
  const lento = api.get('/x')
  await vi.advanceTimersByTimeAsync(8_000)
  await lento
  expect(aviso).not.toHaveBeenCalledWith(true)

  await vi.advanceTimersByTimeAsync(16 * 60_000)
  const frio = api.get('/x')
  await vi.advanceTimersByTimeAsync(3_000)
  expect(aviso.mock.lastCall).toEqual([true])
  await vi.advanceTimersByTimeAsync(8_000)
  await frio
})

/** Falla como un error de CORS hasta que pasan `ms`; después contesta. */
function fetchArrancando(ms: number) {
  const listo = Date.now() + ms
  const mock = vi.fn(async (_url: string, _init?: RequestInit) => {
    if (Date.now() < listo) throw new TypeError('Failed to fetch')
    return new Response('{"ok":true}')
  })
  vi.stubGlobal('fetch', mock)
  return (final: string) => mock.mock.calls.filter(([url]) => url.endsWith(final)).length
}

it('si falla mientras arranca, muestra el aviso y repite el GET cuando levanta', async () => {
  const api = await cargarApi()
  const llamadas = fetchArrancando(20_000)
  const pedidos = Promise.all([api.get('/x'), api.get('/y')])
  await vi.advanceTimersByTimeAsync(100)
  expect(aviso.mock.lastCall).toEqual([true])
  await vi.advanceTimersByTimeAsync(25_000)
  expect(await pedidos).toEqual([{ ok: true }, { ok: true }])
  expect(aviso.mock.lastCall).toEqual([false])
  expect(llamadas('/health')).toBeLessThan(10) // una sola espera para los dos
})

it('una escritura que falla no se repite sola', async () => {
  const api = await cargarApi()
  const llamadas = fetchArrancando(10_000)
  const error = api.post('/x', {}).catch((e: unknown) => e)
  await vi.advanceTimersByTimeAsync(15_000)
  expect(await error).toBeInstanceOf(TypeError)
  expect(llamadas('/x')).toBe(1)
  expect(aviso.mock.lastCall).toEqual([false])
})

it('si no levanta nunca, saca el aviso y deja pasar el error', async () => {
  const api = await cargarApi()
  fetchArrancando(Infinity)
  const error = api.get('/x').catch((e: unknown) => e)
  await vi.advanceTimersByTimeAsync(100_000)
  expect(await error).toBeInstanceOf(TypeError)
  expect(aviso.mock.lastCall).toEqual([false])
})
