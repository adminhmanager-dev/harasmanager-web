// WEB-021 (parte 2): escrituras de caballoService por los dos caminos.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  const cadena: Record<string, unknown> & { resultado: Record<string, unknown> } = {
    resultado: { data: null, error: null },
  }
  for (const m of ['select', 'order', 'eq', 'in', 'insert', 'update', 'single']) cadena[m] = vi.fn(() => cadena)
  cadena.then = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
    Promise.resolve(cadena.resultado).then(ok, ko)
  return {
    usaApi: vi.fn<(dominio: string) => boolean>(),
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    rpc: vi.fn(),
    from: vi.fn(() => cadena),
    cadena,
    auth: { sociedadActiva: { id: 'soc-1' } as { id: string } | null },
  }
})

vi.mock('../lib/api', () => ({ usaApi: h.usaApi, api: { get: h.get, post: h.post, put: h.put } }))
vi.mock('../lib/supabase', () => ({ getSupabaseClient: () => ({ rpc: h.rpc, from: h.from }) }))
vi.mock('../store/authStore', () => ({ useAuthStore: { getState: () => h.auth } }))

import { caballoService, type ActualizarCaballoPayload, type NuevoCaballoPayload } from './caballoService'
import type { BulkCaballoPayload } from '../utils/importarCaballos'

const nuevo: NuevoCaballoPayload = { nombre: 'Luna', categoria: 'Yegua', raza_id: 3, numero_chip: '985' }
/** El cuerpo de CaballoIn completo: lo que no vino va null y el sexo sale de la categoría. */
const cuerpoNuevo = {
  nombre: 'Luna',
  fecha_nacimiento: null,
  categoria: 'Yegua',
  sexo: 'H',
  observaciones: null,
  domador: null,
  rol_reproductivo: null,
  raza_id: 3,
  pelaje_id: null,
  numero_chip: '985',
  numero_registro: null,
  campo_id: null,
  padre_id: null,
  padre_nombre: null,
  madre_id: null,
  madre_nombre: null,
}

beforeEach(() => {
  vi.clearAllMocks()
  h.cadena.resultado = { data: null, error: null }
  h.auth = { sociedadActiva: { id: 'soc-1' } }
})

describe('altas', () => {
  it('crear con flag: POST /sociedades/{id}/caballos con el cuerpo completo y sin claves de más', async () => {
    h.usaApi.mockReturnValue(true)
    h.post.mockResolvedValue({ id: 'c1' })
    const conExtra = { ...nuevo, prenada: true } as NuevoCaballoPayload
    expect(await caballoService.crear(conExtra, 'soc-1')).toEqual({ id: 'c1' })
    expect(h.usaApi).toHaveBeenCalledWith('caballos')
    expect(h.post).toHaveBeenCalledWith('/sociedades/soc-1/caballos', cuerpoNuevo)
    expect(h.from).not.toHaveBeenCalled()
  })

  it('crearParaVet con flag: una sola llamada, con genealogía y campo incluidos', async () => {
    h.usaApi.mockReturnValue(true)
    h.post.mockResolvedValue({ id: 'c2', nombre: 'Luna' })
    const r = await caballoService.crearParaVet({ ...nuevo, padre_nombre: 'Tango', campo_id: 'k1' }, 'vet-1')
    expect(r).toEqual({ id: 'c2' })
    expect(h.post).toHaveBeenCalledTimes(1)
    expect(h.post).toHaveBeenCalledWith('/vet/caballos', { ...cuerpoNuevo, padre_nombre: 'Tango', campo_id: 'k1' })
    expect(h.rpc).not.toHaveBeenCalled()
  })

  it('crearParaVet con flag: el tope del plan sube como ApiError', async () => {
    h.usaApi.mockReturnValue(true)
    const err = Object.assign(new Error('Límite'), { status: 422, code: 'vet_limite_gratuito' })
    h.post.mockRejectedValueOnce(err)
    await expect(caballoService.crearParaVet(nuevo, 'vet-1')).rejects.toBe(err)
  })

  it('crearParaVet sin flag: RPC y después la edición del vet', async () => {
    h.usaApi.mockReturnValue(false)
    h.rpc.mockResolvedValue({ data: 'c3', error: null })
    expect(await caballoService.crearParaVet(nuevo, 'vet-1')).toEqual({ id: 'c3' })
    expect(h.rpc).toHaveBeenCalledWith('crear_caballo_veterinario', expect.objectContaining({ p_nombre: 'Luna' }))
    // Yegua implica sexo → completa con actualizar_caballo_veterinario.
    expect(h.rpc).toHaveBeenCalledWith('actualizar_caballo_veterinario', expect.objectContaining({ p_caballo_id: 'c3' }))
    expect(h.post).not.toHaveBeenCalled()
  })
})

describe('ediciones', () => {
  const edicion: ActualizarCaballoPayload = { nombre: 'Luna', categoria: 'Yegua', prenada: true, fecha_prenez: '2026-03-01' }

  it('actualizar con flag: PUT /caballos/{id} con la preñez solo si vino', async () => {
    h.usaApi.mockReturnValue(true)
    await caballoService.actualizar('c1', edicion)
    expect(h.put).toHaveBeenLastCalledWith(
      '/caballos/c1',
      expect.objectContaining({ prenada: true, fecha_prenez: '2026-03-01', sexo: 'H' }),
    )

    await caballoService.actualizar('c1', { nombre: 'Luna', categoria: 'Yegua' })
    expect(h.put.mock.lastCall?.[1]).not.toHaveProperty('prenada')

    await caballoService.actualizar('c1', { ...edicion, prenada: false })
    expect(h.put).toHaveBeenLastCalledWith('/caballos/c1', expect.objectContaining({ prenada: false, fecha_prenez: null }))
    expect(h.from).not.toHaveBeenCalled()
  })

  it('actualizarComoVet con flag: mismo endpoint, sin preñez (como la RPC)', async () => {
    h.usaApi.mockReturnValue(true)
    await caballoService.actualizarComoVet('c1', edicion)
    expect(h.put).toHaveBeenCalledWith('/caballos/c1', expect.not.objectContaining({ prenada: expect.anything() }))
    expect(h.rpc).not.toHaveBeenCalled()
  })

  it('actualizar sin flag: update directo con la regla de no-Yegua', async () => {
    h.usaApi.mockReturnValue(false)
    await caballoService.actualizar('c1', { ...edicion, categoria: 'Caballo' })
    expect(h.from).toHaveBeenCalledWith('caballo')
    expect(h.cadena.update).toHaveBeenCalledWith(expect.objectContaining({ prenada: false, fecha_prenez: null }))
    expect(h.put).not.toHaveBeenCalled()
  })

  it('editarMasivo con flag: sociedad activa, solo las claves que vinieron', async () => {
    h.usaApi.mockReturnValue(true)
    await caballoService.editarMasivo(['c1', 'c2'], { campo_id: null, categoria: '', prenada: null })
    expect(h.post).toHaveBeenCalledWith('/sociedades/soc-1/caballos/edicion-masiva', {
      ids: ['c1', 'c2'],
      cambios: { campo_id: null, prenada: false },
    })
  })

  it('editarMasivo con flag sin sociedad activa: error, no llama a la API', async () => {
    h.usaApi.mockReturnValue(true)
    h.auth = { sociedadActiva: null }
    await expect(caballoService.editarMasivo(['c1'], { categoria: 'Yegua' })).rejects.toThrow('sociedad activa')
    expect(h.post).not.toHaveBeenCalled()
  })

  it('editarMasivoComoVet con flag: null explícito quita el campo, sin UUID centinela; lotes de 500', async () => {
    h.usaApi.mockReturnValue(true)
    const ids = Array.from({ length: 501 }, (_, i) => `c${i}`)
    await caballoService.editarMasivoComoVet(ids, { campo_id: null, rol_reproductivo: null })
    expect(h.post).toHaveBeenCalledTimes(2)
    expect(h.post.mock.calls[0][0]).toBe('/vet/caballos/edicion-masiva')
    expect(h.post.mock.calls[0][1]).toEqual({
      ids: ids.slice(0, 500),
      cambios: { campo_id: null, rol_reproductivo: null },
    })
    expect(h.post.mock.calls[1][1]).toEqual({ ids: ['c500'], cambios: { campo_id: null, rol_reproductivo: null } })
  })

  it('editarMasivoComoVet sin flag: RPC con el UUID centinela', async () => {
    h.usaApi.mockReturnValue(false)
    h.rpc.mockResolvedValue({ data: null, error: null })
    await caballoService.editarMasivoComoVet(['c1'], { campo_id: null })
    expect(h.rpc).toHaveBeenCalledWith(
      'editar_masivo_veterinario',
      expect.objectContaining({ p_campo_id: '00000000-0000-0000-0000-000000000000' }),
    )
  })
})

describe('baja y preñez', () => {
  it('con flag: POST /baja y PUT /prenez (mismo endpoint para vet y miembro)', async () => {
    h.usaApi.mockReturnValue(true)
    await caballoService.darDeBaja('c1')
    await caballoService.togglePrenada('c1', true, '2026-03-01', true)
    await caballoService.togglePrenada('c1', false, '2026-03-01', false)
    expect(h.post).toHaveBeenCalledWith('/caballos/c1/baja')
    expect(h.put).toHaveBeenCalledWith('/caballos/c1/prenez', { prenada: true, fecha_prenez: '2026-03-01' })
    expect(h.put).toHaveBeenCalledWith('/caballos/c1/prenez', { prenada: false, fecha_prenez: null })
    expect(h.rpc).not.toHaveBeenCalled()
    expect(h.from).not.toHaveBeenCalled()
  })

  it('sin flag: vet por RPC, miembro por update directo', async () => {
    h.usaApi.mockReturnValue(false)
    h.rpc.mockResolvedValue({ data: null, error: null })
    await caballoService.togglePrenada('c1', true, null, true)
    await caballoService.darDeBaja('c1')
    expect(h.rpc).toHaveBeenCalledWith('toggle_prenada_veterinario', {
      p_caballo_id: 'c1',
      p_prenada: true,
      p_fecha_prenez: null,
    })
    expect(h.cadena.update).toHaveBeenCalledWith({ activo: false })
    expect(h.put).not.toHaveBeenCalled()
  })
})

describe('importarMasivo', () => {
  const fila = (nombre: string, rp?: string): BulkCaballoPayload => ({
    nombre,
    fecha_nacimiento: null,
    categoria: 'Caballo',
    rol_reproductivo: null,
    raza_id: null,
    pelaje_id: null,
    campo_id: null,
    marca_id: 'm1',
    numero_registro: rp,
    padre_nombre: null,
    madre_nombre: null,
    domador: null,
  })

  it('con flag: omite duplicados (RP, o nombre sin RP), da de alta el resto y junta errores por fila', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue([
      { nombre: 'Viejo', numero_registro: 'RP-1' },
      { nombre: 'Sin RP', numero_registro: null },
    ])
    h.post.mockImplementation(async (_ruta: string, body: { nombre: string }) => {
      if (body.nombre === 'Malo') throw new Error('Nombre inválido')
      return { id: body.nombre }
    })

    const r = await caballoService.importarMasivo(
      [fila('Otro', 'rp-1'), fila('sin rp'), fila('Nuevo', 'RP-2'), fila('Nuevo bis', 'RP-2'), fila('Malo'), fila('Bien')],
      'soc-1',
    )

    expect(h.get).toHaveBeenCalledWith('/sociedades/soc-1/caballos')
    expect(r).toEqual({ insertados: 2, errores: [{ index: 2, message: 'Nombre inválido' }], omitidos: 3 })
    // marca_id no está en CaballoIn: no viaja.
    expect(h.post.mock.calls[0][1]).not.toHaveProperty('marca_id')
    expect(h.from).not.toHaveBeenCalled()
  })

  it('sin flag: insert en bloque por Supabase', async () => {
    h.usaApi.mockReturnValue(false)
    h.cadena.resultado = { data: [], error: null }
    const r = await caballoService.importarMasivo([fila('Uno')], 'soc-1')
    expect(r).toEqual({ insertados: 1, errores: [], omitidos: 0 })
    expect(h.cadena.insert).toHaveBeenCalledWith([expect.objectContaining({ nombre: 'Uno', sociedad_id: 'soc-1' })])
    expect(h.post).not.toHaveBeenCalled()
  })
})
