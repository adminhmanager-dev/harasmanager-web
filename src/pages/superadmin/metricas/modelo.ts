// Lógica de la pestaña Métricas, sin React: filtros ↔ URL, valor de cada KPI y sus avisos.
import type { Granularidad, MetricaDef, MetricaSerie, MetricasOut } from '../../../services/metricasService'
import { hoyAR, sumarDias } from '../../../utils/fecha'

export interface Filtros {
  desde: string
  hasta: string
  granularidad: Granularidad
  sociedadId: string | null
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/
const GRANULARIDADES: Granularidad[] = ['dia', 'semana', 'mes']
export const PRESETS = [7, 30, 90, 365] as const

/** Últimos `dias` días cerrados. Hoy no entra: las métricas se calculan al cierre del día. */
export function rangoDe(dias: number, hoy = hoyAR()): { desde: string; hasta: string } {
  return { desde: sumarDias(hoy, -dias), hasta: sumarDias(hoy, -1) }
}

export function leerFiltros(p: URLSearchParams, hoy = hoyAR()): Filtros {
  const defecto = rangoDe(30, hoy)
  const desde = p.get('desde') ?? ''
  const hasta = p.get('hasta') ?? ''
  const valido = FECHA.test(desde) && FECHA.test(hasta) && desde <= hasta
  const g = p.get('granularidad') as Granularidad
  return {
    ...(valido ? { desde, hasta } : defecto),
    granularidad: GRANULARIDADES.includes(g) ? g : 'dia',
    sociedadId: p.get('sociedad_id') || null,
  }
}

/** Las que la API puede responder con estos filtros. Las pendientes todavía no tienen de dónde salir. */
export function consultables(catalogo: MetricaDef[], sociedadId: string | null): MetricaDef[] {
  return catalogo.filter((m) => !m.pendiente && (!sociedadId || m.dimensiones.includes('sociedad_id')))
}

export interface Resumen {
  valor: number | null
  /** El valor real es mayor al último tramo que mide el histograma. */
  fueraDeEscala: boolean
  /** Qué representa: el total del rango (flujos) o el último período con dato. */
  periodo: string | null
}

/** Los flujos se suman. Stocks, usuarios distintos y tasas no: vale el último período con dato. */
export function resumir(m: MetricaSerie): Resumen {
  const puntos = m.series[0]?.puntos ?? []
  const conDato = puntos.filter((p) => p.valor !== null || p.fuera_de_escala)
  const ultimo = conDato.at(-1)
  if (!ultimo) return { valor: null, fueraDeEscala: false, periodo: null }
  if (m.tipo === 'flujo') {
    return { valor: conDato.reduce((s, p) => s + (p.valor ?? 0), 0), fueraDeEscala: false, periodo: null }
  }
  return { valor: ultimo.valor, fueraDeEscala: ultimo.fuera_de_escala ?? false, periodo: ultimo.periodo }
}

export function avisosDe(m: MetricaSerie): string[] {
  const avisos: string[] = []
  if (!m.completo) avisos.push('Faltan días sin calcular en este rango: el número puede cambiar.')
  if (m.version_mezclada) avisos.push('La definición cambió dentro del rango: los períodos no son del todo comparables.')
  if (m.cobertura_auditoria !== null && m.cobertura_auditoria < 100) {
    avisos.push(`La auditoría cubre el ${numero.format(m.cobertura_auditoria)}% de las tablas: puede faltar actividad.`)
  }
  if (m.solo_trafico_api) avisos.push('Solo cuenta lo que pasa por la API, no lo que todavía va directo a Supabase.')
  return avisos
}

const numero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })

export function formatear(valor: number | null, unidad: string, fueraDeEscala = false): string {
  if (fueraDeEscala) return `> 10.000 ${unidad}`
  if (valor === null) return '—'
  if (unidad === '%') return `${numero.format(valor)}%`
  return unidad === 'ms' ? `≤ ${numero.format(valor)} ms` : numero.format(valor)
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export function etiquetaPeriodo(fecha: string, g: Granularidad): string {
  const [anio, mes, dia] = fecha.split('-').map(Number)
  if (g === 'mes') return `${MESES[mes - 1]} ${anio}`
  return `${g === 'semana' ? 'sem. del ' : ''}${dia} ${MESES[mes - 1]}`
}

// El color es del origen, no de su puesto: filtrar no repinta. Orden y tonos validados sobre zinc-900
// con el validador de paletas (daltonismo y contraste).
export const ORIGENES = [
  { id: 'api', nombre: 'API', color: '#338ced' },
  { id: 'supabase', nombre: 'Supabase directo', color: '#e76624' },
  { id: 'job', nombre: 'Jobs', color: '#00a888' },
  { id: 'sistema_api', nombre: 'Sistema (API)', color: '#d28e05' },
  { id: 'sistema', nombre: 'Sistema (base)', color: '#e24d8b' },
] as const

export interface Avance { total: number; directas: number; porcentajeDirecto: number | null }

/** Cuánto se sigue escribiendo directo a Supabase: tiene que llegar a 0 antes de cortar el acceso. */
export function avanceMigracion(datos: MetricasOut): Avance {
  let total = 0
  let directas = 0
  for (const s of datos.metricas[0]?.series ?? []) {
    const suma = s.puntos.reduce((n, p) => n + (p.valor ?? 0), 0)
    total += suma
    if (s.valor_dimension === 'supabase') directas += suma
  }
  return { total, directas, porcentajeDirecto: total === 0 ? null : (directas / total) * 100 }
}

// ── Geometría del gráfico ──

/** Tope "redondo" del eje: 1, 2 o 5 × 10ⁿ. */
export function topeEje(maximo: number): number {
  if (maximo <= 0) return 1
  const base = 10 ** Math.floor(Math.log10(maximo))
  return [1, 2, 5, 10].map((k) => k * base).find((t) => t >= maximo) ?? maximo
}

/** Un tramo por cada corrida de períodos con dato: los huecos no se unen con una línea. */
export function tramos(valores: (number | null)[], x: (i: number) => number, y: (v: number) => number): string[] {
  const salida: string[] = []
  let actual = ''
  valores.forEach((v, i) => {
    if (v === null) {
      if (actual) salida.push(actual)
      actual = ''
      return
    }
    actual += `${actual ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`
  })
  if (actual) salida.push(actual)
  return salida
}
