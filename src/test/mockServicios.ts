/**
 * Dobles de `lib/api` y `lib/supabase` para probar un service por los dos caminos.
 *
 *   const h = await vi.hoisted(async () => (await import('../test/mockServicios')).crearMocks())
 *   vi.mock('../lib/api', () => h.modApi)
 *   vi.mock('../lib/supabase', () => h.modSupabase)
 */
import { expect, vi } from 'vitest'

export function crearMocks() {
  // Query builder de supabase-js: cada método devuelve la misma cadena y al hacer await da `resultado`.
  const cadena: Record<string, unknown> & { resultado: Record<string, unknown> } = {
    resultado: { data: [], error: null },
  }
  for (const m of [
    'select', 'order', 'eq', 'neq', 'is', 'in', 'or', 'gte', 'lte', 'contains', 'limit', 'range',
    'insert', 'update', 'delete', 'upsert', 'single', 'maybeSingle',
  ]) {
    cadena[m] = vi.fn(() => cadena)
  }
  cadena.then = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
    Promise.resolve(cadena.resultado).then(ok, ko)

  const usaApi = vi.fn<(dominio: string) => boolean>()
  const get = vi.fn(), post = vi.fn(), put = vi.fn(), patch = vi.fn(), del = vi.fn()
  const rpc = vi.fn<(nombre: string, args?: unknown) => unknown>(() => cadena)
  const from = vi.fn<(tabla: string) => unknown>(() => cadena)
  const invoke = vi.fn<(nombre: string, opts?: unknown) => Promise<unknown>>()
  const getUser = vi.fn(async () => ({ data: { user: { id: 'yo' } } }))
  // Storage: `bucket` son las operaciones de `storage.from(<bucket>)`.
  const bucket = { upload: vi.fn(), remove: vi.fn(), createSignedUrl: vi.fn(), list: vi.fn() }
  const storageFrom = vi.fn<(nombre: string) => typeof bucket>(() => bucket)
  const cliente = { rpc, from, functions: { invoke }, auth: { getUser }, storage: { from: storageFrom } }

  return {
    usaApi, get, post, put, patch, del, rpc, from, invoke, cadena, bucket, storageFrom,
    modApi: { usaApi, api: { get, post, put, patch, delete: del } },
    modSupabase: { getSupabaseClient: () => cliente },
    reiniciar(resultado: Record<string, unknown> = { data: [], error: null }) {
      vi.clearAllMocks()
      cadena.resultado = resultado
    },
    /** Prende solo estos dominios (sin argumentos, ninguno). */
    prender(...dominios: string[]) {
      usaApi.mockImplementation((d) => dominios.includes(d))
    },
    sinSupabase() {
      expect(from).not.toHaveBeenCalled()
      expect(rpc).not.toHaveBeenCalled()
      expect(invoke).not.toHaveBeenCalled()
      expect(storageFrom).not.toHaveBeenCalled()
    },
    sinApi() {
      for (const f of [get, post, put, patch, del]) expect(f).not.toHaveBeenCalled()
    },
  }
}
