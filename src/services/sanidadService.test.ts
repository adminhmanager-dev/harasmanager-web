// WEB-025: sanidadService por los dos caminos (flag `sanidad`) y la lógica que salió de los modales.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = await vi.hoisted(async () => (await import('../test/mockServicios')).crearMocks())
vi.mock('../lib/api', () => h.modApi)
vi.mock('../lib/supabase', () => h.modSupabase)

import { contarDuenios, sanidadService } from './sanidadService'
import type { NuevoPlanSanitario, TrabajoSanitario } from '../types/sanidad'

const trabajoApi = {
  id: 't1', plan_id: 'p', sociedad_id: 's1', vet_owner_id: null, nombre: 'Vacuna', fecha_programada: '2026-12-01',
  estado: 'pendiente', tratamiento: null, observaciones: null, fecha_realizado: null, creado_por: 'u',
  compartido_con: 'v', created_at: 'x', creador: 'Ana Paz',
  caballos: [
    { id: 'r1', trabajo_id: 't1', caballo_id: 'c1', excluido: false, estado: null, historial_id: null, caballo_nombre: null, numero_registro: 'RP', campo_nombre: 'Norte' },
    { id: 'r2', trabajo_id: 't1', caballo_id: 'c2', excluido: false, estado: null, historial_id: null, caballo_nombre: null, numero_registro: null, campo_nombre: null },
  ],
}
const plan: NuevoPlanSanitario = {
  trabajos: [
    { nombre: 'Vacuna', fecha: '2026-12-01', tratamiento: null },
    { nombre: 'Herrado', fecha: '2026-12-05', tratamiento: 'x' },
  ],
  caballos: [
    { id: 'c1', sociedad_id: 's1' }, { id: 'c2', sociedad_id: null }, { id: 'c3', sociedad_id: 's1' },
  ],
  observaciones: 'obs', vetId: null, otorgarAcceso: false,
}
const itemsEsperados = [
  { sociedad_id: 's1', nombre: 'Vacuna', fecha_programada: '2026-12-01', tratamiento: null, observaciones: 'obs', caballo_ids: ['c1', 'c3'] },
  { sociedad_id: null, nombre: 'Vacuna', fecha_programada: '2026-12-01', tratamiento: null, observaciones: 'obs', caballo_ids: ['c2'] },
  { sociedad_id: 's1', nombre: 'Herrado', fecha_programada: '2026-12-05', tratamiento: 'x', observaciones: 'obs', caballo_ids: ['c1', 'c3'] },
  { sociedad_id: null, nombre: 'Herrado', fecha_programada: '2026-12-05', tratamiento: 'x', observaciones: 'obs', caballo_ids: ['c2'] },
]
const t = (id: string) => ({
  id, sociedad_id: 's1', vet_owner_id: null, nombre: `T${id}`, tratamiento: null, observaciones: null, compartido_con: 'v',
}) as TrabajoSanitario
const celdas = [
  { caballoRowId: 'r1', caballoId: 'c1', trabajo: t('1') },
  { caballoRowId: 'r2', caballoId: 'c2', trabajo: t('1') },
  { caballoRowId: 'r3', caballoId: 'c1', trabajo: t('2') },
]

beforeEach(() => h.reiniciar())

it('contarDuenios: una sociedad cuenta una vez y los propios del vet son un dueño más', () => {
  expect(contarDuenios(plan.caballos)).toBe(2)
  expect(contarDuenios([])).toBe(0)
})

describe('flag prendido', () => {
  beforeEach(() => h.prender('sanidad'))

  it('listados con los embeds que leen las pantallas', async () => {
    h.get.mockResolvedValue([trabajoApi])
    const [x] = await sanidadService.listarTrabajos('s1')
    expect(x.creador).toMatchObject({ nombre: 'Ana Paz' })
    expect(x.caballos?.[0].caballo).toEqual({ nombre: '', numero_registro: 'RP', campo: { nombre: 'Norte' } })
    expect(x.caballos?.[1].caballo).toBeUndefined()
    await sanidadService.listarTrabajosVet()
    await sanidadService.listarPorCaballo('c1')
    await sanidadService.listarCatalogoGlobales()
    await sanidadService.listarCatalogo('s1')
    expect(h.get.mock.calls.map((c) => c[0])).toEqual([
      '/sociedades/s1/sanidad/trabajos', '/vet/sanidad/trabajos', '/caballos/c1/sanidad/trabajos',
      '/catalogos/trabajos-sanitarios', '/sociedades/s1/sanidad/catalogo',
    ])
    h.sinSupabase()
  })

  it('crear plan: separa por dueño y manda todo en un pedido', async () => {
    h.post.mockResolvedValue({ plan_id: 'p9' })
    expect(await sanidadService.crearPlan({ ...plan, vetId: 'v', otorgarAcceso: true })).toBe('p9')
    expect(h.post).toHaveBeenCalledExactlyOnceWith('/sanidad/planes', { items: itemsEsperados, vet_id: 'v', otorgar_acceso: true })
  })

  it('posponer celdas: las deja pendientes y manda los grupos; el plan lo arma la API', async () => {
    h.post.mockResolvedValue({ cantidad: 0 })
    expect(await sanidadService.posponerCeldas(celdas, '2026-12-20', 'u')).toBe(2)
    expect(h.post.mock.calls).toEqual([
      ['/sanidad/planes/cerrar', { items: ['r1', 'r2', 'r3'].map((id) => ({ caballo_row_id: id, estado: 'pendiente' })) }],
      ['/sanidad/planes/reprogramar-pendientes', {
        fecha: '2026-12-20',
        grupos: [{ trabajo_id: '1', caballo_ids: ['c1', 'c2'] }, { trabajo_id: '2', caballo_ids: ['c1'] }],
      }],
    ])
    h.sinSupabase()
  })

  it('posponer celdas: si falla el cierre no se crea el plan nuevo', async () => {
    h.post.mockRejectedValueOnce(new Error('Sin permiso'))
    await expect(sanidadService.posponerCeldas(celdas, 'f', 'u')).rejects.toThrow('Sin permiso')
    expect(h.post).toHaveBeenCalledTimes(1)
  })

  it('compartir, accesos, completar, editar, mover, sincronizar, borrar y cancelar', async () => {
    h.post.mockResolvedValue({ cantidad: 3 })
    expect(await sanidadService.compartirTrabajos(['t'], 'v', true)).toBe(3)
    expect(h.post).toHaveBeenLastCalledWith('/sanidad/trabajos/compartir', { trabajo_ids: ['t'], vet_id: 'v', otorgar_acceso: true })
    expect(await sanidadService.completarTrabajo('t', ['r1'])).toBe(3)
    expect(h.post).toHaveBeenLastCalledWith('/sanidad/trabajos/t/completar', { excluido_row_ids: ['r1'] })
    await sanidadService.caballosSinAcceso('v', ['c'])
    expect(h.post).toHaveBeenLastCalledWith('/sanidad/caballos-sin-acceso', { vet_id: 'v', caballo_ids: ['c'] })
    await sanidadService.reprogramarTrabajos(['t'], 'f')
    expect(h.post).toHaveBeenLastCalledWith('/sanidad/trabajos/reprogramar', { trabajo_ids: ['t'], fecha: 'f' })
    await sanidadService.cancelarTrabajo('t')
    expect(h.post).toHaveBeenLastCalledWith('/sanidad/trabajos/t/cancelar')
    await sanidadService.actualizarTrabajo('t', { nombre: 'n' })
    expect(h.patch).toHaveBeenCalledWith('/sanidad/trabajos/t', { nombre: 'n' })
    await sanidadService.sincronizarCaballos('t', ['c'])
    expect(h.put).toHaveBeenCalledWith('/sanidad/trabajos/t/caballos', { caballo_ids: ['c'] })
    await sanidadService.eliminarTrabajos(['a', 'b'])
    expect(h.del.mock.calls.map((c) => c[0])).toEqual(['/sanidad/trabajos/a', '/sanidad/trabajos/b'])
    h.sinSupabase()
  })

  it('listas vacías: no llaman a nada', async () => {
    expect(await sanidadService.caballosSinAcceso('v', [])).toEqual([])
    expect(await sanidadService.cerrarPlan([])).toBe(0)
    await sanidadService.reprogramarTrabajos([], 'f')
    await sanidadService.eliminarTrabajos([])
    h.sinApi()
  })
})

describe('flag apagado: todo por Supabase', () => {
  beforeEach(() => h.prender())

  it('crear plan: la misma RPC con los mismos items que armaba el modal', async () => {
    h.cadena.resultado = { data: 'p1', error: null }
    expect(await sanidadService.crearPlan(plan)).toBe('p1')
    expect(h.rpc).toHaveBeenCalledWith('crear_plan_sanitario_compartido', {
      p_items: itemsEsperados, p_vet_id: null, p_otorgar_acceso: false,
    })
  })

  it('posponer celdas: cierra por RPC e inserta un trabajo por tipo', async () => {
    h.cadena.resultado = { data: [{ id: 'n1' }, { id: 'n2' }], error: null }
    expect(await sanidadService.posponerCeldas(celdas, '2026-12-20', 'u')).toBe(2)
    expect(h.rpc.mock.calls[0][0]).toBe('cerrar_plan_sanitario')
    const insert = h.cadena.insert as ReturnType<typeof vi.fn>
    expect(insert.mock.calls[0][0]).toEqual([
      expect.objectContaining({ nombre: 'T1', fecha_programada: '2026-12-20', creado_por: 'u', compartido_con: 'v' }),
      expect.objectContaining({ nombre: 'T2' }),
    ])
    expect(insert.mock.calls[1][0]).toEqual([
      { trabajo_id: 'n1', caballo_id: 'c1' }, { trabajo_id: 'n1', caballo_id: 'c2' }, { trabajo_id: 'n2', caballo_id: 'c1' },
    ])
  })

  it('el resto sigue en sus tablas y RPCs', async () => {
    await sanidadService.listarTrabajos('s')
    await sanidadService.listarTrabajosVet()
    await sanidadService.listarPorCaballo('c')
    await sanidadService.actualizarTrabajo('t', { nombre: 'n' })
    await sanidadService.reprogramarTrabajos(['t'], 'f')
    await sanidadService.sincronizarCaballos('t', ['c'])
    await sanidadService.eliminarTrabajos(['t'])
    await sanidadService.cancelarTrabajo('t')
    await sanidadService.completarTrabajo('t', ['r'])
    await sanidadService.compartirTrabajos(['t'], 'v', false)
    await sanidadService.caballosSinAcceso('v', ['c'])
    expect(new Set(h.from.mock.calls.map((c) => c[0]))).toEqual(new Set(['trabajo_sanitario', 'trabajo_sanitario_caballo']))
    expect(h.rpc.mock.calls.map((c) => c[0])).toEqual([
      'completar_trabajo_sanitario', 'compartir_trabajos_con_vet', 'caballos_sin_acceso_vet',
    ])
    h.sinApi()
  })
})
