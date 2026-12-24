// Métricas del superadmin (WEB-061). Solo existe por la API: no hay camino Supabase.
import { api } from '../lib/api'
import type { Api, Schema } from '../types/api'

export type MetricaDef = Schema<'MetricaDef'>
export type MetricaSerie = Schema<'MetricaSerie'>
export type MetricasOut = Schema<'MetricasOut'>
export type Granularidad = MetricasOut['granularidad']

export interface ConsultaMetricas {
  ids: string[]
  desde: string
  hasta: string
  granularidad: Granularidad
  dimension?: string
  sociedadId?: string | null
}

const MAX_IDS = 20 // tope de `ids` por pedido

export const metricasService = {
  async catalogo(): Promise<MetricaDef[]> {
    return api.get<Api<'GET', '/superadmin/metricas/catalogo'>>('/superadmin/metricas/catalogo')
  },

  async consultar(c: ConsultaMetricas): Promise<MetricasOut> {
    const tandas: string[][] = []
    for (let i = 0; i < c.ids.length; i += MAX_IDS) tandas.push(c.ids.slice(i, i + MAX_IDS))
    if (tandas.length === 0) throw new Error('No hay métricas para consultar.')

    const partes = await Promise.all(tandas.map((ids) => {
      const q = new URLSearchParams(ids.map((id) => ['ids', id]))
      q.set('desde', c.desde)
      q.set('hasta', c.hasta)
      q.set('granularidad', c.granularidad)
      if (c.dimension) q.set('dimension', c.dimension)
      if (c.sociedadId) q.set('sociedad_id', c.sociedadId)
      return api.get<Api<'GET', '/superadmin/metricas'>>(`/superadmin/metricas?${q}`)
    }))

    // Tan fresca y tan completa como su peor parte, igual que hace la API dentro de un pedido.
    const fechas = partes.map((p) => p.calculado_at)
    return {
      ...partes[0],
      completo: partes.every((p) => p.completo),
      calculado_at: fechas.includes(null) ? null : (fechas as string[]).reduce((a, b) => (a < b ? a : b)),
      metricas: partes.flatMap((p) => p.metricas),
    }
  },
}
