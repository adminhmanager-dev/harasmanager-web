// WEB-024: historialService por los dos caminos (flag `historial`).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = await vi.hoisted(async () => (await import('../test/mockServicios')).crearMocks())
vi.mock('../lib/api', () => h.modApi)
vi.mock('../lib/supabase', () => h.modSupabase)

import { historialService, type NuevaConsultaPayload } from './historialService'

const resumen = {
  id: 'h1', fecha_consulta: '2026-12-01T12:00:00Z', estado: 'realizada', caballo_id: 'c1', caballo_nombre: null,
  numero_registro: 'RP-9', sociedad_id: 's', tipo: null, diagnostico: 'ok', tratamiento: null,
  proxima_consulta: null, trabajo_externo: true, veterinario: 'Ana Paz', creado_por: 'v1',
}
const ficha = {
  id: 'h1', caballo_id: 'c1', fecha_consulta: '2026-12-01T12:00:00Z', estado: 'pendiente', tipo_consulta_id: 2,
  tipo: 'Control', diagnostico: null, tratamiento: null, observaciones: null, proxima_consulta: null,
  imagen_url: null, trabajo_externo: false, creado_por: 'v1', veterinario: 'Ana Paz', created_at: 'x',
  partes_afectadas: [{ id: 'p', parte_cuerpo_id: 3, parte_nombre: 'Nudo', lado: 'izquierdo', descripcion: null }],
  medicamentos: [{ id: 'm', medicamento: 'Fenil', dosis: null, via_administracion: null, duracion_dias: 3 }],
}
const payload: NuevaConsultaPayload = {
  caballoId: 'c1', tipoConsultaId: 2, fechaConsulta: '2026-12-01T12:00:00Z', creadoPor: 'v1',
  imagenUrl: 'https://x.supabase.co/storage/v1/object/public/caballos/consultas/c1/1.jpg',
  partesAfectadas: [{ parteCuerpoId: 3, lado: 'izquierdo' }],
  medicamentos: [{ medicamento: 'Fenil', duracionDias: 3 }],
}

beforeEach(() => h.reiniciar())

describe('flag prendido', () => {
  beforeEach(() => h.prender('historial'))

  it('listados: ruta de la sociedad o del veterinario', async () => {
    h.get.mockResolvedValue([resumen])
    expect(await historialService.listarRecientesTodos('s', 8)).toEqual([expect.objectContaining({ caballo_nombre: '—', tipo: 'Consulta' })])
    await historialService.listarRecientesVet(5)
    const [r] = await historialService.listarRealizadas({ sociedadId: 's', externo: true })
    expect(r).toMatchObject({ trabajo_externo: true, veterinario: 'Ana Paz', caballo_nombre: expect.stringContaining('RP-9') })
    await historialService.listarRealizadas({})
    expect(h.get.mock.calls.map((c) => c[0])).toEqual([
      '/sociedades/s/historial?orden=desc&limite=8',
      '/vet/historial/recientes?limite=5',
      '/sociedades/s/historial?estado=realizada&orden=desc&limite=100&externo=true',
      '/vet/historial?estado=realizada&orden=desc&limite=100',
    ])
    h.sinSupabase()
  })

  it('calendario: pide tandas hasta traer todo el rango, sin repetir filas', async () => {
    const tanda = Array.from({ length: 500 }, (_, i) => ({ ...resumen, id: `h${i}` }))
    h.get.mockResolvedValueOnce(tanda).mockResolvedValueOnce([tanda[499], { ...resumen, id: 'ultima' }])
    const r = await historialService.listarPorRango('2026-12-01', '2026-12-31')
    expect(r).toHaveLength(501)
    expect(h.get.mock.calls[0][0]).toMatch(/^\/vet\/historial\?desde=2026-12-01T00%3A00%3A00Z&hasta=2026-12-31T23%3A59%3A59Z&orden=asc&limite=500$/)
    expect(h.get.mock.calls[1][0]).toContain('desde=2026-12-01T12%3A00%3A00Z')
  })

  it('calendario: una tanda llena que no trae nada nuevo corta', async () => {
    h.get.mockResolvedValue(Array.from({ length: 500 }, (_, i) => ({ ...resumen, id: `h${i}` })))
    expect(await historialService.listarPorRango('a', 'b', 's')).toHaveLength(500)
    expect(h.get).toHaveBeenCalledTimes(2)
  })

  it('ficha: traduce partes, medicamentos, tipo y autor', async () => {
    h.get.mockResolvedValueOnce(ficha).mockResolvedValueOnce([ficha])
    const esperado = {
      cat_tipo_consulta: { id: 2, nombre: 'Control' },
      usuario: { nombre: 'Ana Paz' },
      historial_parte_afectada: [{ lado: 'izquierdo', cat_parte_cuerpo: { nombre: 'Nudo' } }],
      historial_medicamento: [{ medicamento: 'Fenil', duracion_dias: 3 }],
    }
    expect(await historialService.obtenerPorId('h1')).toMatchObject(esperado)
    expect(await historialService.listarPorCaballo('c1')).toMatchObject([esperado])
  })

  it('alta y edición: un solo pedido con partes y medicamentos; la URL legacy viaja como path', async () => {
    h.post.mockResolvedValue(ficha)
    expect(await historialService.crear(payload)).toEqual({ id: 'h1' })
    const [ruta, body] = h.post.mock.calls[0]
    expect(ruta).toBe('/caballos/c1/historial')
    expect(body).toMatchObject({
      tipo_consulta_id: 2, estado: 'realizada', imagen_url: 'consultas/c1/1.jpg',
      partes_afectadas: [{ parte_cuerpo_id: 3, lado: 'izquierdo', descripcion: null }],
      medicamentos: [{ medicamento: 'Fenil', duracion_dias: 3 }],
    })
    expect(body).not.toHaveProperty('creado_por')

    await historialService.actualizar('h1', payload)
    expect(h.put.mock.calls[0][0]).toBe('/historial/h1')
    expect(h.put.mock.calls[0][1].estado).toBeUndefined() // sin estado, la API conserva el que tenía
    h.sinSupabase()
  })

  it('reagendar, eliminar y anular', async () => {
    await historialService.reagendar('h1', 'f')
    expect(h.put).toHaveBeenCalledWith('/historial/h1/fecha', { fecha_consulta: 'f' })
    await historialService.eliminar('h1')
    await historialService.anular('h2')
    expect(h.post.mock.calls.map((c) => c[0])).toEqual(['/historial/h1/anulacion', '/historial/h2/anulacion'])
    h.sinSupabase()
  })

  it('anular una consulta ajena: el 403 de la API sube tal cual', async () => {
    const err = Object.assign(new Error('Solo quien cargó la consulta puede modificarla'), { status: 403, code: 'forbidden' })
    h.post.mockRejectedValue(err)
    await expect(historialService.anular('h1')).rejects.toBe(err)
  })

  it('alertas del veterinario', async () => {
    h.get.mockResolvedValue([{ historial_id: 'h', caballo_nombre: null, dias_restantes: 2 }])
    expect((await historialService.listarAlertasVet())[0].caballo_nombre).toBe('—')
    expect(h.get).toHaveBeenCalledWith('/vet/alertas')
  })
})

describe('flag apagado: todo por Supabase', () => {
  beforeEach(() => h.prender())

  it('tablas y RPCs de siempre', async () => {
    await historialService.listarRecientesTodos('s')
    await historialService.listarPorRango('a', 'b')
    await historialService.listarRealizadas({})
    await historialService.listarPorCaballo('c')
    await historialService.reagendar('h', 'f')
    await historialService.eliminar('h')
    h.cadena.resultado = { data: { id: 'h1' }, error: null }
    expect(await historialService.crear(payload)).toEqual({ id: 'h1' })
    await historialService.actualizar('h1', payload)
    expect(new Set(h.from.mock.calls.map((c) => c[0]))).toEqual(
      new Set(['historial_clinico', 'historial_parte_afectada', 'historial_medicamento']),
    )
    await historialService.anular('h1')
    expect(h.rpc).toHaveBeenCalledWith('anular_consulta', { p_historial_id: 'h1' })
    h.cadena.resultado = { data: [], error: null }
    await historialService.listarAlertasVet()
    expect(h.rpc).toHaveBeenLastCalledWith('get_alertas_vet')
    h.sinApi()
  })
})
