// WEB-023: crianzaService por los dos caminos (flag `cria`).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  const cadena: Record<string, unknown> & { resultado: Record<string, unknown> } = {
    resultado: { data: null, error: null },
  }
  for (const m of [
    'select', 'order', 'eq', 'in', 'or', 'gte', 'lte', 'contains', 'limit', 'range',
    'insert', 'update', 'delete', 'upsert', 'single',
  ]) {
    cadena[m] = vi.fn(() => cadena)
  }
  cadena.then = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
    Promise.resolve(cadena.resultado).then(ok, ko)
  return {
    usaApi: vi.fn<(dominio: string) => boolean>(),
    get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), del: vi.fn(),
    rpc: vi.fn(() => cadena),
    from: vi.fn(() => cadena),
    cadena,
    auth: {} as { rol: string | null; sociedadActiva: { id: string } | null; user: { id: string } | null },
  }
})

vi.mock('../lib/api', () => ({
  usaApi: h.usaApi,
  api: { get: h.get, post: h.post, put: h.put, patch: h.patch, delete: h.del },
}))
vi.mock('../lib/supabase', () => ({ getSupabaseClient: () => ({ rpc: h.rpc, from: h.from }) }))
vi.mock('../store/authStore', () => ({ useAuthStore: { getState: () => h.auth } }))

import { crianzaService } from './crianzaService'
import type { NuevoEmbrionPayload, NuevoRegistroCriaPayload, PlazosVet } from '../types/crianza'

const VET = { rol: 'veterinario', sociedadActiva: null, user: { id: 'vet-1' } }
const ADMIN = { rol: 'admin', sociedadActiva: { id: 'soc-1' }, user: { id: 'adm-1' } }

const registroApi = {
  id: 'r1', caballo_id: 'c1', sociedad_id: 'soc-1', fecha: '2026-12-01', veterinario_id: 'vet-1',
  ovario_izq: ['OV'], ovario_der: [], utero: [], obs_chips: ['IN'], padrillo_id: 'p1', ov_dias: null,
  review_dias: 3, review_desc: null, fecha_flushing_programada: null, motivo: null, diagnostico: null,
  tratamiento: null, observaciones: null, origen_recordatorio_id: null, created_at: '2026-12-01T10:00:00Z',
  caballo_nombre: 'Luna', caballo_rol_reproductivo: 'Donante', veterinario: 'Ana De la Paz', padrillo_nombre: 'Rayo',
}
const recordatorioApi = {
  id: 'rec1', caballo_id: 'c1', sociedad_id: 'soc-1', tipo: 'OXI', fecha_vto: '2026-12-02', fecha_original: null,
  estado: 'pendiente', auto_generado: true, veterinario_id: 'vet-1', notas: null, origen_registro_id: 'r1',
  cancel_motivo: null, transferencia_id: null, eco_numero: null, flushing_id: null,
  caballo_nombre: 'Luna', caballo_rol_reproductivo: 'Donante', veterinario: null,
}
const embrionApi = {
  id: 'e1', flushing_id: 'f1', creado_por: null, caballo_donante_id: 'c1', sociedad_id: 'soc-1', padrillo_id: 'p1',
  estadio: 'Mórula', grado: 1, tamanio: null, zona_pelucida: null, estado: 'transferido', fecha_extraccion: null,
  lugar_almacenamiento: null, notas: null, created_at: '2026-12-01T10:00:00Z', donante_nombre: 'Luna',
  padrillo_nombre: 'Rayo', flushing_veterinario_id: 'vet-1',
  transferencias: [{
    fecha: '2026-12-03', caballo_receptora_id: 'c2', clasificacion: 'Fresco', receptora_nombre: 'Sol',
    receptora_pelaje: 'Zaino', ecografias: [{ numero: 1, fecha: '2026-12-15', resultado: 'prenada' }],
  }],
}
const nuevoRegistro: NuevoRegistroCriaPayload = {
  caballo_id: 'c1', sociedad_id: 'soc-1', fecha: '2026-12-01', veterinario_id: 'vet-1', ovario_izq: ['OV'],
  ovario_der: [], utero: [], obs_chips: ['IN'], padrillo_id: 'p1', ov_dias: null, review_dias: 3,
  review_desc: null, fecha_flushing_programada: null, motivo: null, diagnostico: null, tratamiento: null,
  observaciones: null, origen_recordatorio_id: null,
}
const plazos: PlazosVet = {
  donante_strelin_a_in: 1, donante_in_a_oxi: 1, donante_ov_a_flushing: 6, donante_ov_sin_in_a_dar_pg: 4,
  donante_pg_a_revision_pg: 3, donante_flushing_a_revision: 4, donante_flushing_aplica_pg: true,
  receptora_pg_a_revision_pg: 4, receptora_ov_a_dar_pg: 3, receptora_transf_a_eco1: 7,
  receptora_transf_a_eco2: 30, receptora_transf_a_eco3: 60,
}
const eco = {
  sociedad_id: 'soc-1', transferencia_id: 't1', caballo_receptora_id: 'c2', veterinario_id: 'vet-1', numero: 1,
  fecha: '2026-12-15', resultado: 'prenada' as const, ovario_izq: [], ovario_der: [], notas: null,
  origen_recordatorio_id: 'rec1',
}

beforeEach(() => {
  vi.clearAllMocks()
  h.cadena.resultado = { data: [], error: null }
  h.auth = ADMIN
})

const conApi = () => h.usaApi.mockImplementation((d) => d === 'cria')
const sinApi = () => h.usaApi.mockReturnValue(false)
const nadaDeSupabase = () => {
  expect(h.from).not.toHaveBeenCalled()
  expect(h.rpc).not.toHaveBeenCalled()
}

describe('flag prendido: cada lectura va a su ruta', () => {
  beforeEach(conApi)

  it.each([
    ['/sociedades/s/cria/registros', () => crianzaService.listarRegistros('s')],
    ['/vet/cria/registros', () => crianzaService.listarRegistrosVet()],
    ['/caballos/c/cria/registros', () => crianzaService.listarRegistrosPorCaballo('c')],
    ['/sociedades/s/cria/recordatorios', () => crianzaService.listarRecordatorios('s')],
    ['/vet/cria/recordatorios', () => crianzaService.listarRecordatoriosVet()],
    ['/caballos/c/cria/recordatorios?fecha=2026-12-02', () => crianzaService.listarRecordatoriosAbiertosDelDia('c', '2026-12-02')],
    ['/cria/flushings/f/recordatorios', () => crianzaService.listarRecordatoriosPorFlushing('f')],
    ['/cria/recordatorios/r/reprogramaciones', () => crianzaService.listarReprogramaciones('r')],
    ['/sociedades/s/cria/flushings', () => crianzaService.listarFlushings('s')],
    ['/vet/cria/flushings', () => crianzaService.listarFlushingsVet()],
    ['/caballos/c/cria/flushings', () => crianzaService.listarFlushingsPorCaballo('c')],
    ['/sociedades/s/cria/transferencias', () => crianzaService.listarTransferencias('s')],
    ['/vet/cria/transferencias', () => crianzaService.listarTransferenciasVet()],
    ['/caballos/c/cria/transferencias', () => crianzaService.listarTransferenciasPorCaballo('c')],
    ['/sociedades/s/cria/ecografias', () => crianzaService.listarEcografias('s')],
    ['/vet/cria/ecografias', () => crianzaService.listarEcografiasVet()],
    ['/sociedades/s/cria/embriones', () => crianzaService.listarTodosEmbriones('s')],
    ['/vet/cria/embriones', () => crianzaService.listarTodosEmbrionesVet()],
    ['/caballos/c/cria/embriones?como=donante', () => crianzaService.listarEmbrionesPorDonante('c')],
    ['/caballos/c/cria/embriones?como=padrillo', () => crianzaService.listarEmbrionesPorPadrillo('c')],
    ['/sociedades/s/cria/embriones?solo_stock=true', () => crianzaService.listarEmbrionesDisponibles('s')],
    ['/sociedades/s/caballos', () => crianzaService.listarAnimalesReproductivos('s')],
    ['/vet/caballos', () => crianzaService.listarAnimalesReproductivosVet()],
    ['/caballos/c/padrillos/ranking', () => crianzaService.listarRankingPadrillos('c')],
    ['/sociedades/s/padrillos/rankings', () => crianzaService.listarRankingsSociedad('s')],
  ])('%s', async (ruta, llamar) => {
    h.get.mockResolvedValue([])
    expect(await llamar()).toEqual([])
    expect(h.get).toHaveBeenCalledExactlyOnceWith(ruta)
    nadaDeSupabase()
  })

  it.each([
    ['registros', () => crianzaService.eliminarRegistro('x')],
    ['transferencias', () => crianzaService.eliminarTransferencia('x')],
    ['ecografias', () => crianzaService.eliminarEcografia('x')],
    ['flushings', () => crianzaService.eliminarFlushing('x')],
    ['embriones', () => crianzaService.eliminarEmbrion('x')],
    ['recordatorios', () => crianzaService.eliminarRecordatorio('x')],
  ])('eliminar %s', async (recurso, llamar) => {
    await llamar()
    expect(h.del).toHaveBeenCalledExactlyOnceWith(`/cria/${recurso}/x`)
    nadaDeSupabase()
  })

  it('traduce las filas planas a los embeds que leen las pantallas', async () => {
    h.get.mockResolvedValueOnce([registroApi])
    const [r] = await crianzaService.listarRegistros('soc-1')
    expect(r).toMatchObject({
      id: 'r1',
      caballo: { nombre: 'Luna', rol_reproductivo: 'Donante' },
      veterinario: { apellido: 'Ana De la Paz' },
      padrillo: { nombre: 'Rayo' },
    })
    expect(r).not.toHaveProperty('caballo_nombre')

    h.get.mockResolvedValueOnce([recordatorioApi])
    expect((await crianzaService.listarRecordatorios('soc-1'))[0]).toMatchObject({
      tipo: 'OXI', caballo: { nombre: 'Luna' }, veterinario: null,
    })

    h.get.mockResolvedValueOnce([embrionApi])
    expect((await crianzaService.listarTodosEmbriones('soc-1'))[0]).toMatchObject({
      donante: { nombre: 'Luna' },
      flushing: { veterinario_id: 'vet-1' },
      cria_transferencia: [{
        receptora: { nombre: 'Sol', pelaje: { nombre: 'Zaino' } },
        cria_ecografia: [{ numero: 1, resultado: 'prenada' }],
      }],
    })
  })

  it('embriones disponibles: filtra por donante', async () => {
    h.get.mockResolvedValue([embrionApi, { ...embrionApi, id: 'e2', caballo_donante_id: 'otra' }])
    expect((await crianzaService.listarEmbrionesDisponibles('s', 'c1')).map((e) => e.id)).toEqual(['e1'])
  })

  it('recordatorios del flushing: solo los abiertos', async () => {
    h.get.mockResolvedValue([recordatorioApi, { ...recordatorioApi, id: 'x', estado: 'hecho' }])
    expect((await crianzaService.listarRecordatoriosPorFlushing('f')).map((r) => r.id)).toEqual(['rec1'])
  })

  it('huboInseminacionEntre', async () => {
    h.get.mockResolvedValueOnce([{ caballo_id: 'c' }]).mockResolvedValueOnce([])
    expect(await crianzaService.huboInseminacionEntre('c', '2026-12-01', '2026-12-08')).toBe(true)
    expect(await crianzaService.huboInseminacionEntre('c', '2026-12-01', '2026-12-08')).toBe(false)
    expect(h.get).toHaveBeenCalledWith('/caballos/c/cria/inseminaciones?desde=2026-12-01&hasta=2026-12-08')
  })

  it('padrillos familiares: ids repetidos en la query, de a 100', async () => {
    h.get.mockResolvedValueOnce([{ padrillo_id: 'p0', parentesco: 'Padre' }]).mockResolvedValueOnce([])
    const ids = Array.from({ length: 150 }, (_, i) => `p${i}`)
    expect(await crianzaService.listarPadrillosFamiliares('c', ids)).toEqual({ p0: 'Padre' })
    expect(h.get).toHaveBeenCalledTimes(2)
    expect(h.get.mock.calls[0][0]).toMatch(/^\/caballos\/c\/padrillos\/familiares\?padrillo_id=p0&padrillo_id=p1&/)
    h.get.mockClear()
    expect(await crianzaService.listarPadrillosFamiliares('c', [])).toEqual({})
    expect(h.get).not.toHaveBeenCalled()
  })
})

describe('flag prendido: escrituras', () => {
  beforeEach(conApi)

  it('registrar acto: arma el body sin sociedad ni veterinario y traduce la respuesta', async () => {
    h.post.mockResolvedValue({ registro: registroApi, recordatorios: [recordatorioApi] })
    const r = await crianzaService.registrarActoReproductivo(nuevoRegistro, 'Donante', { OXI: 1 }, 5)

    const [ruta, body] = h.post.mock.calls[0]
    expect(ruta).toBe('/caballos/c1/cria/registros')
    expect(body).toMatchObject({ rol_reproductivo: 'Donante', ajustes_fin_semana: { OXI: 1 }, dias_revision_1pg: 5 })
    for (const campo of ['caballo_id', 'sociedad_id', 'veterinario_id']) expect(body).not.toHaveProperty(campo)
    expect(r.registro.caballo?.nombre).toBe('Luna')
    expect(r.recordatorios[0].id).toBe('rec1')
    nadaDeSupabase()
  })

  it('editar registro: manda solo lo que la API acepta', async () => {
    h.get.mockResolvedValue(registroApi)
    await crianzaService.actualizarRegistro('r1', { ...nuevoRegistro, observaciones: 'ok' })
    const [ruta, body] = h.patch.mock.calls[0]
    expect(ruta).toBe('/cria/registros/r1')
    expect(body).toMatchObject({ observaciones: 'ok', obs_chips: ['IN'] })
    for (const campo of ['fecha', 'caballo_id', 'review_dias', 'sociedad_id']) expect(body).not.toHaveProperty(campo)
  })

  it('editar registro: cambiar un campo que la API no edita avisa y no guarda nada', async () => {
    h.get.mockResolvedValue(registroApi)
    await expect(
      crianzaService.actualizarRegistro('r1', { ...nuevoRegistro, fecha: '2026-12-09', review_dias: null }),
    ).rejects.toThrow(/la fecha, los días de revisión/)
    expect(h.patch).not.toHaveBeenCalled()
  })

  it('ovulación, posponer, estado y edición de recordatorio', async () => {
    await crianzaService.editarOvulacion('r1', '2026-12-01', '2026-12-07', 'vet-1', 'c1')
    expect(h.put).toHaveBeenCalledWith('/cria/registros/r1/ovulacion', {
      fecha: '2026-12-01', fecha_flushing: '2026-12-07', veterinario_id: 'vet-1', caballo_id: 'c1',
    })
    await crianzaService.posponerRecordatorio('rec1', '2026-12-05', 'lluvia', 'vet-1')
    expect(h.post).toHaveBeenCalledWith('/cria/recordatorios/rec1/posponer', { nueva_fecha: '2026-12-05', motivo: 'lluvia' })
    await crianzaService.actualizarEstadoRecordatorio('rec1', 'cancelado', 'x')
    expect(h.patch).toHaveBeenCalledWith('/cria/recordatorios/rec1', { estado: 'cancelado', cancel_motivo: 'x' })
    await crianzaService.actualizarRecordatorio('rec1', { notas: 'n' })
    expect(h.patch).toHaveBeenLastCalledWith('/cria/recordatorios/rec1', { notas: 'n' })
    nadaDeSupabase()
  })

  it('vencidos: no persiste nada (lo hace la API)', async () => {
    await crianzaService.marcarVencidos(['a'])
    expect(h.patch).not.toHaveBeenCalled()
    nadaDeSupabase()
  })

  it('marcar hechos: por la sociedad activa o por la ruta del vet', async () => {
    await crianzaService.marcarRecordatoriosHechos(['a'])
    expect(h.post).toHaveBeenCalledWith('/sociedades/soc-1/cria/recordatorios/hechos', { ids: ['a'] })
    h.auth = VET
    await crianzaService.marcarRecordatoriosHechos(['a'])
    expect(h.post).toHaveBeenLastCalledWith('/vet/cria/recordatorios/hechos', { ids: ['a'] })
    h.post.mockClear()
    await crianzaService.marcarRecordatoriosHechos([])
    expect(h.post).not.toHaveBeenCalled()
  })

  it('embriones: la donante va en la ruta y el resto sin campos que resuelve la API', async () => {
    h.post.mockResolvedValue([embrionApi])
    const p: NuevoEmbrionPayload = {
      flushing_id: 'f1', creado_por: null, caballo_donante_id: 'c1', sociedad_id: 'soc-1', padrillo_id: 'p1',
      estadio: 'Mórula', grado: 1, tamanio: null, zona_pelucida: null, estado: 'disponible', fecha_extraccion: null,
      lugar_almacenamiento: null, notas: null,
    }
    expect((await crianzaService.crearEmbriones([p]))[0].id).toBe('e1')
    const [ruta, body] = h.post.mock.calls[0]
    expect(ruta).toBe('/caballos/c1/cria/embriones')
    expect(body.embriones[0]).not.toHaveProperty('sociedad_id')
    expect(body.embriones[0]).not.toHaveProperty('creado_por')

    await expect(crianzaService.crearEmbriones([p, { ...p, caballo_donante_id: 'c9' }])).rejects.toThrow(/una sola donante/)
  })

  it('ecografías: alta, resultado con revisión y corrección', async () => {
    h.post.mockResolvedValue({ ...eco, id: 'x', receptora_nombre: 'Sol', receptora_prenada: true, veterinario: 'Ana' })
    expect((await crianzaService.registrarEcografia(eco)).receptora?.nombre).toBe('Sol')
    await crianzaService.registrarResultadoEcografia(eco, 5)
    expect(h.post.mock.calls[0][0]).toBe('/cria/transferencias/t1/ecografias')
    expect(h.post.mock.calls[0][1].revision_dias).toBeNull()
    expect(h.post.mock.calls[1][1].revision_dias).toBe(5)
    await crianzaService.actualizarEcografia({ ...eco, id: 'x', created_at: '', updated_at: '' }, eco)
    expect(h.patch).toHaveBeenCalledWith('/cria/ecografias/x', {
      fecha: eco.fecha, resultado: 'prenada', ovario_izq: [], ovario_der: [], notas: null,
    })
  })

  it('flushing, rol, estado, ranking', async () => {
    h.post.mockResolvedValue({ id: 'f1', created_at: 'x', caballo_nombre: 'Luna' })
    await crianzaService.crearFlushing({
      caballo_id: 'c1', sociedad_id: 'soc-1', fecha: '2026-12-01', veterinario_id: 'vet-1', es_negativo: false,
      cantidad: 1, padrillo_id: null, origen_recordatorio_id: null, pg_given: true, cancelado: false, notas: null,
    })
    expect(h.post.mock.calls[0][0]).toBe('/caballos/c1/cria/flushings')
    expect(h.post.mock.calls[0][1]).not.toHaveProperty('veterinario_id')
    await crianzaService.cerrarRecordatoriosFlushing('c1', 'f1')
    expect(h.post).toHaveBeenLastCalledWith('/cria/flushings/f1/cerrar-ciclo')
    await crianzaService.actualizarFlushing('f1', { notas: 'n' })
    expect(h.patch).toHaveBeenCalledWith('/cria/flushings/f1', { notas: 'n' })
    await crianzaService.actualizarRolReproductivo('c1', 'Donante')
    expect(h.put).toHaveBeenCalledWith('/caballos/c1/cria/rol', { rol_reproductivo: 'Donante' })
    await crianzaService.actualizarEstadoReproductivo('c1', 'soc-1', 'ov', 'flushing', 'vet-1')
    expect(h.put).toHaveBeenCalledWith('/caballos/c1/cria/estado', { estado: 'flushing', motivo: null })
    await crianzaService.guardarRankingPadrillos('c1', ['p2', 'p1'])
    expect(h.put).toHaveBeenCalledWith('/caballos/c1/padrillos/ranking', { padrillo_ids: ['p2', 'p1'] })
    nadaDeSupabase()
  })

  it('transferencia: escribe y re-lee por la API', async () => {
    h.post.mockResolvedValue({ transferencia_id: 't1' })
    h.get.mockResolvedValue({ id: 't1', created_at: 'x', receptora_nombre: 'Sol', receptora_prenada: false, veterinario: 'Ana Paz' })
    const t = await crianzaService.registrarTransferenciaEmbrionaria({
      sociedad_id: 's', fecha: 'f', caballo_receptora_id: 'r', caballo_donante_id: 'd', embrion_id: 'e',
      padrillo_id: null, flushing_id: null, ovario_izq: [], ovario_der: [], cl_calidad: null, tono_uterino: null,
      tono_cervical: null, clasificacion: null, notas: null,
    })
    expect(h.get).toHaveBeenCalledWith('/cria/transferencias/t1')
    expect(t).toMatchObject({ receptora: { nombre: 'Sol', prenada: false }, veterinario: { apellido: 'Ana Paz' } })
    nadaDeSupabase()
  })
})

describe('configuración propia del veterinario', () => {
  beforeEach(conApi)

  it('veterinario: por la API', async () => {
    h.auth = VET
    h.get.mockResolvedValue([{ id: 'a1', nombre: 'IN', activo: true }])
    expect(await crianzaService.listarMisChips()).toEqual([{ id: 'a1', nombre: 'IN', activo: true, veterinario_id: 'vet-1' }])
    await crianzaService.listarMisChipsConInactivos()
    await crianzaService.listarMisReglas()
    await crianzaService.getConfiguracionEfectiva('vet-1')
    expect(h.get.mock.calls.map((c) => c[0])).toEqual([
      '/vet/acciones', '/vet/acciones?incluir_inactivas=true', '/vet/cria/reglas', '/vet/plazos',
    ])

    h.post.mockResolvedValue({ id: 'a2', nombre: 'PG', activo: true })
    await crianzaService.crearChipObs({ veterinario_id: 'vet-1', nombre: 'PG' })
    expect(h.post).toHaveBeenCalledWith('/vet/acciones', { nombre: 'PG' })
    await crianzaService.actualizarChipObs('a2', false)
    expect(h.patch).toHaveBeenCalledWith('/vet/acciones/a2', { activo: false })
    const regla = { rol: 'Ambas' as const, accion_disparadora: 'IN', accion_recordatorio: 'X', dias: 2 }
    await crianzaService.crearRegla({ ...regla, veterinario_id: 'vet-1' })
    expect(h.post).toHaveBeenLastCalledWith('/vet/cria/reglas', regla)
    await crianzaService.eliminarRegla('g1')
    expect(h.del).toHaveBeenCalledWith('/vet/cria/reglas/g1')
    await crianzaService.guardarMisPlazos('vet-1', plazos)
    expect(h.put).toHaveBeenCalledWith('/vet/plazos', plazos)
    nadaDeSupabase()
  })

  it('admin: la API contestaría 403, así que los plazos siguen por la RPC', async () => {
    await crianzaService.getConfiguracionEfectiva('adm-1')
    expect(h.rpc).toHaveBeenCalledWith('get_configuracion_cria_efectiva', { p_veterinario_id: 'adm-1' })
    expect(h.get).not.toHaveBeenCalled()
  })
})

describe('flag apagado: todo sigue por Supabase', () => {
  beforeEach(sinApi)

  it.each([
    ['cria_registro_clinico', () => crianzaService.listarRegistros('s')],
    ['cria_recordatorio', () => crianzaService.listarRecordatoriosVet()],
    ['cria_flushing', () => crianzaService.listarFlushings('s')],
    ['cria_transferencia', () => crianzaService.listarTransferenciasPorCaballo('c')],
    ['cria_ecografia', () => crianzaService.listarEcografias('s')],
    ['embrion', () => crianzaService.listarTodosEmbriones('s')],
    ['caballo', () => crianzaService.listarAnimalesReproductivos('s')],
    ['cat_chip_obs', () => crianzaService.listarMisChips()],
    ['cria_recordatorio', () => crianzaService.marcarVencidos(['a'])],
    ['cria_registro_clinico', () => crianzaService.actualizarRegistro('r1', { fecha: 'x' })],
    ['cria_plazo_vet', () => crianzaService.guardarMisPlazos('v', plazos)],
  ])('%s', async (tabla, llamar) => {
    await llamar()
    expect(h.from).toHaveBeenCalledWith(tabla)
  })

  it.each([
    ['registrar_acto_reproductivo', () => crianzaService.registrarActoReproductivo(nuevoRegistro, 'Donante')],
    ['editar_ovulacion', () => crianzaService.editarOvulacion('r', 'f', 'g', 'v', 'c')],
    ['eliminar_registro_cria', () => crianzaService.eliminarRegistro('r')],
    ['registrar_resultado_ecografia', () => crianzaService.registrarResultadoEcografia(eco, null)],
    ['get_padrillos_familiares', () => crianzaService.listarPadrillosFamiliares('d', ['p'])],
    ['guardar_ranking_padrillos', () => crianzaService.guardarRankingPadrillos('d', ['p'])],
    ['get_caballos_veterinario', () => crianzaService.listarAnimalesReproductivosVet()],
  ])('rpc %s', async (rpc, llamar) => {
    await llamar()
    expect((h.rpc.mock.calls as unknown[][])[0][0]).toBe(rpc)
  })

  it('no toca la API', async () => {
    await crianzaService.listarRegistros('s')
    for (const f of [h.get, h.post, h.put, h.patch, h.del]) expect(f).not.toHaveBeenCalled()
  })
})
