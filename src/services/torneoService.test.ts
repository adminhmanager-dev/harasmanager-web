// WEB-026: torneoService por los dos caminos (flag `torneos`).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = await vi.hoisted(async () => (await import('../test/mockServicios')).crearMocks())
vi.mock('../lib/api', () => h.modApi)
vi.mock('../lib/supabase', () => h.modSupabase)

import { torneoService } from './torneoService'

const nuevo = {
  sociedad_id: 's', nombre: 'Abierto', temporada: null, fecha_inicio: null, fecha_fin: null, notas: null,
  jugadores: [{ nombre: 'Juan' }, { nombre: 'Ana', usuario_id: 'u' }],
}

beforeEach(() => h.reiniciar())

describe('flag prendido', () => {
  beforeEach(() => h.prender('torneos'))

  it('alta: torneo y jugadores en un solo pedido', async () => {
    h.post.mockResolvedValue({ id: 't', estado: 'activo' })
    expect((await torneoService.crear(nuevo)).id).toBe('t')
    const { sociedad_id, ...body } = nuevo
    expect(h.post).toHaveBeenCalledExactlyOnceWith(`/sociedades/${sociedad_id}/torneos`, body)
  })

  it('tablero en un solo pedido', async () => {
    const caballo = { id: 'c', nombre: 'X', numero_registro: null, categoria: null, pelaje: null, campo: null }
    h.get.mockResolvedValue({ torneo: { id: 't', estado: 'activo' }, jugadores: [{ id: 'j' }], disponibles: [], por_jugador: { j: [caballo] } })
    expect(await torneoService.cargarTablero('t')).toMatchObject({ torneo: { id: 't' }, porJugador: { j: [caballo] } })
    expect(h.get).toHaveBeenCalledExactlyOnceWith('/torneos/t/tablero')
  })

  it('arrastrar: a un jugador o de vuelta a disponibles', async () => {
    await torneoService.guardarColumna('t', 'j', ['a', 'b'])
    await torneoService.guardarColumna('t', null, ['a'])
    expect(h.put.mock.calls).toEqual([
      ['/torneos/t/jugadores/j/caballos', { caballo_ids: ['a', 'b'] }],
      ['/torneos/t/disponibles', { caballo_ids: ['a'] }],
    ])
  })

  it('el resto', async () => {
    h.get.mockResolvedValueOnce([{ id: 't', cantidad_jugadores: 2 }])
    expect(await torneoService.listar('s')).toEqual([expect.objectContaining({ cantidad_jugadores: 2 })])
    await torneoService.cambiarEstado('t', 'finalizado')
    expect(h.patch).toHaveBeenCalledWith('/torneos/t', { estado: 'finalizado' })
    await torneoService.agregarJugadores('t', [{ nombre: 'Leo' }])
    expect(h.post).toHaveBeenCalledWith('/torneos/t/jugadores', { jugadores: [{ nombre: 'Leo' }] })
    await torneoService.agregarJugadores('t', [])
    expect(h.post).toHaveBeenCalledTimes(1)
    await torneoService.quitarJugador('t', 'j')
    await torneoService.eliminar('t')
    expect(h.del.mock.calls.map((c) => c[0])).toEqual(['/torneos/t/jugadores/j', '/torneos/t'])
    h.sinSupabase()
  })
})

describe('flag apagado: todo por Supabase', () => {
  it('tablas de siempre y la RPC del tablero', async () => {
    h.prender()
    await torneoService.listar('s')
    h.cadena.resultado = { data: { id: 't', sociedad_id: 's' }, error: null }
    await torneoService.crear({ ...nuevo, jugadores: [] })
    await torneoService.quitarJugador('t', 'j')
    await torneoService.guardarColumna('t', null, ['a'])
    expect(h.rpc).toHaveBeenCalledWith('guardar_asignaciones_torneo', { p_torneo_id: 't', p_jugador_id: null, p_caballo_ids: ['a'] })
    expect(new Set(h.from.mock.calls.map((c) => c[0]))).toEqual(new Set(['torneo', 'torneo_jugador']))
    h.sinApi()
  })
})
