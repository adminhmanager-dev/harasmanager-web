// WEB-020: catalogoService por los dos caminos, con la caché en memoria.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  usaApi: vi.fn<(dominio: string) => boolean>(),
  get: vi.fn(),
  from: vi.fn(),
  order: vi.fn(),
}))

vi.mock('../lib/api', () => ({ usaApi: h.usaApi, api: { get: h.get } }))
vi.mock('../lib/supabase', () => ({
  getSupabaseClient: () => ({
    from: (tabla: string) => {
      h.from(tabla)
      return { select: () => ({ order: h.order }) }
    },
  }),
}))

import { _internals, catalogoService } from './catalogoService'

const razas = [{ id: 1, nombre: 'Criollo' }, { id: 2, nombre: 'Polo Argentino' }]

const casos = [
  ['tiposConsulta', 'cat_tipo_consulta', '/catalogos/tipos-consulta'],
  ['partesCuerpo', 'cat_parte_cuerpo', '/catalogos/partes-cuerpo'],
  ['razas', 'cat_raza', '/catalogos/razas'],
  ['pelajes', 'cat_pelaje', '/catalogos/pelajes'],
] as const

describe('catalogoService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    _internals.limpiarCache()
  })

  it.each(casos)('%s con flag apagado lee %s de Supabase', async (fn, tabla) => {
    h.usaApi.mockReturnValue(false)
    h.order.mockResolvedValue({ data: razas, error: null })

    expect(await catalogoService[fn]()).toEqual(razas)
    expect(h.from).toHaveBeenCalledWith(tabla)
    expect(h.order).toHaveBeenCalledWith('nombre')
    expect(h.get).not.toHaveBeenCalled()
  })

  it.each(casos)('%s con flag prendido va a GET %s', async (fn, _tabla, ruta) => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue(razas)

    expect(await catalogoService[fn]()).toEqual(razas)
    expect(h.usaApi).toHaveBeenCalledWith('catalogos')
    expect(h.get).toHaveBeenCalledWith(ruta)
    expect(h.from).not.toHaveBeenCalled()
  })

  it('cachea: llamadas repetidas o simultáneas hacen un solo request', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue(razas)

    await Promise.all([catalogoService.razas(), catalogoService.razas()])
    await catalogoService.razas()
    expect(h.get).toHaveBeenCalledTimes(1)
  })

  it('si falla, no queda cacheado el error', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockRejectedValueOnce(new Error('caída')).mockResolvedValueOnce(razas)

    await expect(catalogoService.pelajes()).rejects.toThrow('caída')
    expect(await catalogoService.pelajes()).toEqual(razas)
  })

  it('error de Supabase sube tal cual', async () => {
    h.usaApi.mockReturnValue(false)
    const err = { code: '42501', message: 'permission denied' }
    h.order.mockResolvedValue({ data: null, error: err })

    await expect(catalogoService.razas()).rejects.toBe(err)
  })
})
