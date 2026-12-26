// WEB-021 (parte 1): listados de caballoService y vetLimiteService por los dos caminos.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  const cadena: Record<string, unknown> & { resultado: Record<string, unknown> } = {
    resultado: { data: null, error: null },
  }
  for (const m of ['select', 'order', 'eq', 'or', 'single']) cadena[m] = vi.fn(() => cadena)
  cadena.then = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
    Promise.resolve(cadena.resultado).then(ok, ko)
  return {
    usaApi: vi.fn<(dominio: string) => boolean>(),
    get: vi.fn(),
    post: vi.fn(),
    rpc: vi.fn(),
    from: vi.fn(() => cadena),
    cadena,
  }
})

vi.mock('../lib/api', () => ({ usaApi: h.usaApi, api: { get: h.get, post: h.post } }))
vi.mock('../lib/supabase', () => ({ getSupabaseClient: () => ({ rpc: h.rpc, from: h.from }) }))

import { caballoService } from './caballoService'
import { vetLimiteService } from './vetLimiteService'

const S = 'soc-1'
// Fila plana: la misma forma en la RPC y en la API.
const fila = {
  id: 'c1',
  nombre: 'Luna',
  activo: true,
  rol_reproductivo: 'Donante',
  prenada: true,
  fecha_prenez: '2026-03-01',
  raza_nombre: 'Criollo',
  pelaje_nombre: 'Tordillo',
  campo_nombre: 'Potrero 1',
  tags: [{ id: 1, nombre: 'Venta', color: null, activo: true }],
}
const esperado = expect.objectContaining({
  id: 'c1',
  prenada: true,
  fecha_prenez: '2026-03-01',
  cat_raza: { nombre: 'Criollo' },
  cat_pelaje: { nombre: 'Tordillo' },
  campo: { nombre: 'Potrero 1' },
  tags: fila.tags,
})

beforeEach(() => {
  vi.clearAllMocks()
  h.cadena.resultado = { data: null, error: null }
})

describe('caballoService: listados', () => {
  it('listar: misma forma por API (GET /sociedades/{id}/caballos) y por RPC', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue([fila])
    const porApi = await caballoService.listar(S)
    expect(h.usaApi).toHaveBeenCalledWith('caballos')
    expect(h.get).toHaveBeenCalledWith(`/sociedades/${S}/caballos`)

    h.usaApi.mockReturnValue(false)
    h.rpc.mockResolvedValue({ data: [fila], error: null })
    const porRpc = await caballoService.listar(S)
    expect(h.rpc).toHaveBeenCalledWith('get_caballos_sociedad', { p_sociedad_id: S })

    expect(porApi).toEqual([esperado])
    expect(porRpc).toEqual([esperado])
  })

  it('listarDelVeterinario y listarCentroVet por GET /vet/caballos', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue([fila, { ...fila, id: 'c2', rol_reproductivo: null }])
    expect(await caballoService.listarDelVeterinario()).toEqual([esperado, expect.anything()])
    expect(await caballoService.listarCentroVet()).toEqual([esperado])
    expect(h.get).toHaveBeenCalledWith('/vet/caballos')
    expect(h.rpc).not.toHaveBeenCalled()
  })

  it('listarDelVeterinario sin flag: RPC get_caballos_veterinario', async () => {
    h.usaApi.mockReturnValue(false)
    h.rpc.mockResolvedValue({ data: [fila], error: null })
    expect(await caballoService.listarDelVeterinario()).toEqual([esperado])
    expect(h.rpc).toHaveBeenCalledWith('get_caballos_veterinario')
    expect(h.get).not.toHaveBeenCalled()
  })

  it('listarDadosDeBaja con flag: incluir_inactivos y se queda con los de baja', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue([fila, { ...fila, id: 'c9', activo: false }])
    const r = await caballoService.listarDadosDeBaja(S)
    expect(h.get).toHaveBeenCalledWith(`/sociedades/${S}/caballos?incluir_inactivos=true`)
    expect(r.map((c) => c.id)).toEqual(['c9'])
  })

  it('pedigree: sociedad y vet por la API; sin flag, tabla y RPC', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue([{ id: 'p1', nombre: 'Padre', categoria: 'Padrillo', activo: false }])
    await caballoService.listarParaPedigree(S)
    await caballoService.listarParaPedigreeVet()
    expect(h.get).toHaveBeenCalledWith(`/sociedades/${S}/caballos/pedigree`)
    expect(h.get).toHaveBeenCalledWith('/vet/caballos/pedigree')

    h.usaApi.mockReturnValue(false)
    h.cadena.resultado = { data: [], error: null }
    h.rpc.mockResolvedValue({ data: [], error: null })
    await caballoService.listarParaPedigree(S)
    await caballoService.listarParaPedigreeVet()
    expect(h.from).toHaveBeenCalledWith('caballo')
    expect(h.rpc).toHaveBeenCalledWith('get_caballos_pedigree_vet')
  })

  it('dashboard: stats y yeguas preñadas salen de GET /sociedades/{id}/dashboard', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue({ total: 9, sinCampo: 1, sinChip: 2, porCategoria: { Yegua: 5 }, yeguasPrenadas: 3 })
    expect(await caballoService.dashboardStats(S)).toEqual({
      total: 9,
      sinCampo: 1,
      sinChip: 2,
      porCategoria: { Yegua: 5 },
    })
    expect(await caballoService.contarYeguasPrenadas(S)).toBe(3)
    expect(h.get).toHaveBeenCalledWith(`/sociedades/${S}/dashboard`)
    expect(h.rpc).not.toHaveBeenCalled()
  })

  it('obtener con flag: anida catálogos y campo como el select de Supabase', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue({
      id: 'c1',
      nombre: 'Luna',
      raza_id: 3,
      raza_nombre: 'Criollo',
      pelaje_id: null,
      pelaje_nombre: null,
      campo_nombre: 'Potrero 1',
      vet_owner_id: null,
    })
    expect(await caballoService.obtener('c1')).toEqual({
      id: 'c1',
      nombre: 'Luna',
      raza_id: 3,
      pelaje_id: null,
      cat_raza: { id: 3, nombre: 'Criollo' },
      cat_pelaje: null,
      campo: { nombre: 'Potrero 1' },
    })
    expect(h.get).toHaveBeenCalledWith('/caballos/c1')
  })

  it('listarDescendencia: arma padre y madre; sin nombre (RLS no lo deja leer) va null', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValueOnce([{
      id: 'h1', nombre: 'Hijo', padre_id: 'p', padre_nombre: 'Rayo', madre_id: 'm', madre_nombre: null,
      raza_nombre: 'Criollo', pelaje_nombre: null, campo_nombre: null,
    }])
    expect((await caballoService.listarDescendencia('c1'))[0]).toMatchObject({
      padre: { id: 'p', nombre: 'Rayo' }, madre: null, cat_raza: { nombre: 'Criollo' }, cat_pelaje: null, campo: null,
    })
    expect(h.get).toHaveBeenCalledWith('/caballos/c1/descendencia')
    expect(h.from).not.toHaveBeenCalled()
  })

  it('listarDescendencia con el flag apagado va por Supabase', async () => {
    h.usaApi.mockReturnValue(false)
    h.cadena.resultado = { data: [], error: null }
    await caballoService.listarDescendencia('c1')
    expect(h.from).toHaveBeenCalledWith('caballo')
    expect(h.get).not.toHaveBeenCalled()
  })
})

describe('vetLimiteService', () => {
  const estado = {
    caballos_propios: 6,
    limite: 5,
    limite_gratuito: 5,
    limite_con_membresia: 25,
    suscripcion_activa: false,
    excedente: 1,
    debe_regularizar: true,
  }

  it('flag prendido: todo por /vet/*', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockImplementation(async (ruta: string) => (ruta === '/vet/estado-limite' ? estado : ruta === '/vet/limites' ? { limite_gratuito: 5 } : []))
    h.post.mockResolvedValue(2)

    expect(await vetLimiteService.estado()).toEqual(estado)
    expect(await vetLimiteService.limiteGratis()).toBe(5)
    expect(await vetLimiteService.listarPropios()).toEqual([])
    expect(await vetLimiteService.listarInactivos()).toEqual([])
    expect(await vetLimiteService.darDeBajaLote(['a', 'b'])).toBe(2)
    expect(await vetLimiteService.reactivarLote(['a'])).toBe(2)

    expect(h.usaApi).toHaveBeenCalledWith('vet')
    expect(h.get).toHaveBeenCalledWith('/vet/caballos/propios')
    expect(h.get).toHaveBeenCalledWith('/vet/caballos/inactivos')
    expect(h.post).toHaveBeenCalledWith('/vet/caballos/baja-lote', { caballo_ids: ['a', 'b'] })
    expect(h.post).toHaveBeenCalledWith('/vet/caballos/reactivar', { caballo_ids: ['a'] })
    expect(h.rpc).not.toHaveBeenCalled()
  })

  it('flag apagado: las RPCs de siempre', async () => {
    h.usaApi.mockReturnValue(false)
    h.rpc.mockImplementation(async (nombre: string) => ({
      data: nombre === 'vet_estado_limite' ? [estado] : nombre === 'vet_limite_gratuito' ? 5 : 1,
      error: null,
    }))

    expect(await vetLimiteService.estado()).toEqual(estado)
    expect(await vetLimiteService.limiteGratis()).toBe(5)
    expect(await vetLimiteService.darDeBajaLote(['a'])).toBe(1)
    expect(await vetLimiteService.reactivarLote(['a'])).toBe(1)
    expect(h.rpc).toHaveBeenCalledWith('dar_de_baja_caballos_veterinario', { p_caballo_ids: ['a'] })
    expect(h.rpc).toHaveBeenCalledWith('reactivar_caballos_veterinario', { p_caballo_ids: ['a'] })
    expect(h.get).not.toHaveBeenCalled()
  })

  it('el tope de la reactivación llega como ApiError con su code', async () => {
    h.usaApi.mockReturnValue(true)
    const err = Object.assign(new Error('Límite del plan'), { status: 422, code: 'vet_limite_gratuito' })
    h.post.mockRejectedValueOnce(err)
    await expect(vetLimiteService.reactivarLote(['a'])).rejects.toBe(err)
  })
})
