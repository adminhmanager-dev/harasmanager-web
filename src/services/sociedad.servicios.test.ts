// WEB-022: campoService, tagService, empresaService (y marcaService, que sigue por Supabase).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  const cadena: Record<string, unknown> & { resultado: Record<string, unknown> } = {
    resultado: { data: null, error: null },
  }
  for (const m of ['select', 'order', 'eq', 'in', 'insert', 'update', 'delete', 'upsert', 'single']) {
    cadena[m] = vi.fn(() => cadena)
  }
  cadena.then = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
    Promise.resolve(cadena.resultado).then(ok, ko)
  return {
    usaApi: vi.fn<(dominio: string) => boolean>(),
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    del: vi.fn(),
    rpc: vi.fn(),
    from: vi.fn(() => cadena),
    cadena,
    auth: { rol: 'admin' as string | null, sociedadActiva: { id: 'soc-1' } as { id: string } | null },
  }
})

vi.mock('../lib/api', () => ({
  usaApi: h.usaApi,
  api: { get: h.get, post: h.post, put: h.put, patch: h.patch, delete: h.del },
}))
vi.mock('../lib/supabase', () => ({ getSupabaseClient: () => ({ rpc: h.rpc, from: h.from }) }))
vi.mock('../store/authStore', () => ({ useAuthStore: { getState: () => h.auth } }))

import { campoService } from './campoService'
import { empresaService } from './empresaService'
import { marcaService } from './marcaService'
import { tagService } from './tagService'

const campo = { id: 'k1', nombre: 'Potrero', descripcion: null, sociedad_id: 'soc-1', vet_owner_id: null }

beforeEach(() => {
  vi.clearAllMocks()
  h.cadena.resultado = { data: null, error: null }
  h.auth = { rol: 'admin', sociedadActiva: { id: 'soc-1' } }
})

describe('campoService (dominio campos)', () => {
  it('flag prendido: listados por la API, con y sin conteo', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue([{ ...campo, caballos_count: 4 }])

    expect(await campoService.listar('soc-1')).toEqual([campo])
    expect(await campoService.listarConConteo('soc-1')).toEqual([{ ...campo, caballos_count: 4 }])
    expect(await campoService.listarDelVeterinario('vet-1')).toEqual([campo])
    expect(await campoService.listarConConteoDelVeterinario('vet-1')).toEqual([{ ...campo, caballos_count: 4 }])

    expect(h.usaApi).toHaveBeenCalledWith('campos')
    expect(h.get).toHaveBeenCalledWith('/sociedades/soc-1/campos')
    expect(h.get).toHaveBeenCalledWith('/vet/campos')
    expect(h.from).not.toHaveBeenCalled()
  })

  it('flag prendido: escrituras con nombre recortado y descripción vacía a null', async () => {
    h.usaApi.mockReturnValue(true)
    h.post.mockResolvedValue({ ...campo, caballos_count: 0 })

    expect(await campoService.crear('  Potrero ', '', 'soc-1')).toEqual(campo)
    await campoService.crearParaVet('Potrero', ' Norte ', 'vet-1')
    await campoService.actualizar('k1', 'Nuevo ', undefined)
    await campoService.eliminar('k1')
    await campoService.asignarCaballo('c1', null)

    expect(h.post).toHaveBeenCalledWith('/sociedades/soc-1/campos', { nombre: 'Potrero', descripcion: null })
    expect(h.post).toHaveBeenCalledWith('/vet/campos', { nombre: 'Potrero', descripcion: 'Norte' })
    expect(h.patch).toHaveBeenCalledWith('/campos/k1', { nombre: 'Nuevo', descripcion: null })
    expect(h.del).toHaveBeenCalledWith('/campos/k1?desasignar=true')
    expect(h.put).toHaveBeenCalledWith('/caballos/c1/campo', { campo_id: null })
    expect(h.from).not.toHaveBeenCalled()
  })

  it('flag apagado: tabla campo por Supabase', async () => {
    h.usaApi.mockReturnValue(false)
    h.cadena.resultado = { data: [campo], error: null }
    expect(await campoService.listar('soc-1')).toEqual([campo])
    await campoService.asignarCaballo('c1', 'k1')
    expect(h.from).toHaveBeenCalledWith('campo')
    expect(h.cadena.update).toHaveBeenCalledWith({ campo_id: 'k1' })
    expect(h.get).not.toHaveBeenCalled()
    expect(h.put).not.toHaveBeenCalled()
  })
})

describe('tagService (dominio tags)', () => {
  const jugador = { id: 1, nombre: 'Jugador', color: null, activo: true }

  it('flag prendido: catálogo, tags de un caballo y reemplazo', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockImplementation(async (ruta: string) => (ruta === '/catalogos/tags' ? [jugador] : [jugador]))

    expect(await tagService.listar()).toEqual([jugador])
    expect(await tagService.deCaballo('c1')).toEqual([jugador])
    await tagService.guardar('c1', [1])

    expect(h.usaApi).toHaveBeenCalledWith('tags')
    expect(h.get).toHaveBeenCalledWith('/catalogos/tags')
    expect(h.get).toHaveBeenCalledWith('/caballos/c1/tags')
    expect(h.put).toHaveBeenCalledWith('/caballos/c1/tags', { tag_ids: [1] })
    expect(h.from).not.toHaveBeenCalled()
  })

  it('porCaballos con flag: sin tags, el caballo no aparece en el mapa (como el camino viejo)', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValueOnce([jugador]).mockResolvedValueOnce([])
    const mapa = await tagService.porCaballos(['c1', 'c2'])
    expect([...mapa.keys()]).toEqual(['c1'])
  })

  it('asignarMasivo con flag: admin por su sociedad activa, vet por /vet', async () => {
    h.usaApi.mockReturnValue(true)
    await tagService.asignarMasivo(['c1'], 1, true)
    expect(h.post).toHaveBeenLastCalledWith('/sociedades/soc-1/caballos/tags', {
      caballo_ids: ['c1'],
      tag_id: 1,
      asignar: true,
    })

    h.auth = { rol: 'veterinario', sociedadActiva: null }
    await tagService.asignarMasivo(['c1'], 1, false)
    expect(h.post).toHaveBeenLastCalledWith('/vet/caballos/tags', { caballo_ids: ['c1'], tag_id: 1, asignar: false })
  })

  it('asignarMasivo con flag: parte en lotes de 500 y no llama con la lista vacía', async () => {
    h.usaApi.mockReturnValue(true)
    await tagService.asignarMasivo([], 1, true)
    expect(h.post).not.toHaveBeenCalled()

    const ids = Array.from({ length: 1001 }, (_, i) => `c${i}`)
    await tagService.asignarMasivo(ids, 1, true)
    expect(h.post.mock.calls.map(([, body]) => (body as { caballo_ids: string[] }).caballo_ids.length)).toEqual([
      500, 500, 1,
    ])
  })

  it('flag apagado: cat_tag y caballo_tag por Supabase', async () => {
    h.usaApi.mockReturnValue(false)
    h.cadena.resultado = { data: [jugador], error: null }
    expect(await tagService.listar()).toEqual([jugador])
    await tagService.asignarMasivo(['c1'], 1, false)
    expect(h.from).toHaveBeenCalledWith('cat_tag')
    expect(h.from).toHaveBeenCalledWith('caballo_tag')
    expect(h.cadena.delete).toHaveBeenCalled()
    expect(h.get).not.toHaveBeenCalled()
    expect(h.post).not.toHaveBeenCalled()
  })
})

describe('empresaService (dominio sociedades)', () => {
  it('flag prendido: GET /sociedades/mias y mapa de nombres', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue([{ id: 's1', nombre: 'La Ana' }])
    expect(await empresaService.mapaNombres()).toEqual(new Map([['s1', 'La Ana']]))
    expect(h.usaApi).toHaveBeenCalledWith('sociedades')
    expect(h.get).toHaveBeenCalledWith('/sociedades/mias')
    expect(h.rpc).not.toHaveBeenCalled()
  })

  it('flag apagado: RPC get_empresas_visibles', async () => {
    h.usaApi.mockReturnValue(false)
    h.rpc.mockResolvedValue({ data: [{ id: 's1', nombre: 'La Ana' }], error: null })
    expect(await empresaService.listarVisibles()).toEqual([{ id: 's1', nombre: 'La Ana' }])
    expect(h.rpc).toHaveBeenCalledWith('get_empresas_visibles')
    expect(h.get).not.toHaveBeenCalled()
  })
})

describe('marcaService', () => {
  it('sigue por Supabase aunque todo esté por la API (no hay endpoint)', async () => {
    h.usaApi.mockReturnValue(true)
    h.cadena.resultado = { data: [], error: null }
    await marcaService.listar('soc-1')
    expect(h.from).toHaveBeenCalledWith('marca')
    expect(h.get).not.toHaveBeenCalled()
  })
})
