// WEB-061. Se renderiza a HTML estático (react-dom/server): alcanza para los estados y no suma dependencias.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = await vi.hoisted(async () => (await import('../../../test/mockServicios')).crearMocks())
vi.mock('../../../lib/api', () => h.modApi)
vi.mock('../../../lib/supabase', () => h.modSupabase)

import { metricasService, type MetricaDef, type MetricaSerie, type MetricasOut } from '../../../services/metricasService'
import { leerTab } from '../tabs'
import GraficoSerie from './GraficoSerie'
import MetricasVista from './MetricasVista'
import { avanceMigracion, avisosDe, consultables, formatear, leerFiltros, resumir, topeEje, tramos } from './modelo'

const def = (d: Partial<MetricaDef>): MetricaDef => ({
  id: 'leads', nombre: 'Contactos nuevos', definicion: 'Personas que dejaron sus datos.', grupo: 'negocio',
  unidad: 'contactos', tipo: 'flujo', fuente: 'lead', version: 1, dimensiones: [], solo_trafico_api: false,
  usa_auditoria: false, pendiente: null, ...d,
})
const punto = (periodo: string, valor: number | null, completo = true) => ({ periodo, valor, completo, fuera_de_escala: false })
const serie = (s: Partial<MetricaSerie>): MetricaSerie => ({
  id: 'leads', tipo: 'flujo', unidad: 'contactos', version: 1, version_mezclada: false, completo: true,
  calculado_at: '2026-12-20T03:00:00Z', solo_trafico_api: false, cobertura_auditoria: null,
  series: [{ valor_dimension: null, puntos: [punto('2026-12-18', 2), punto('2026-12-19', 3)] }], ...s,
})
const datos = (metricas: MetricaSerie[], d: Partial<MetricasOut> = {}): MetricasOut => ({
  desde: '2026-12-18', hasta: '2026-12-19', granularidad: 'dia', calculado_at: '2026-12-20T03:00:00Z', completo: true, metricas, ...d,
})
const filtros = leerFiltros(new URLSearchParams('desde=2026-12-18&hasta=2026-12-19'))
const ver = (p: Partial<Parameters<typeof MetricasVista>[0]>) =>
  renderToStaticMarkup(
    <MetricasVista catalogo={[def({})]} datos={datos([serie({})])} origenes={null} filtros={filtros}
      cargando={false} error={undefined} onReintentar={() => {}} {...p} />,
  )

beforeEach(() => h.reiniciar())

describe('filtros en la URL', () => {
  it('un link con filtros abre la misma vista', () => {
    expect(leerFiltros(new URLSearchParams('desde=2026-01-01&hasta=2026-03-31&granularidad=mes&sociedad_id=s'))).toEqual({
      desde: '2026-01-01', hasta: '2026-03-31', granularidad: 'mes', sociedadId: 's',
    })
  })
  it('sin filtros o con basura: últimos 30 días cerrados', () => {
    const defecto = { desde: '2026-11-24', hasta: '2026-12-23', granularidad: 'dia', sociedadId: null }
    for (const q of ['', 'desde=ayer&hasta=hoy', 'desde=2026-12-10&hasta=2026-12-01', 'granularidad=siglo']) {
      expect(leerFiltros(new URLSearchParams(q), '2026-12-24')).toEqual(defecto)
    }
  })
  it('las pestañas nuevas solo existen con la API', () => {
    const p = new URLSearchParams('tab=metricas')
    expect(leerTab(p, true)).toBe('metricas')
    expect(leerTab(p, false)).toBe('empresas')
    expect(leerTab(new URLSearchParams('tab=xx'), true)).toBe('empresas')
  })
})

describe('valor de cada KPI', () => {
  it('los flujos se suman; el resto vale el último período con dato', () => {
    expect(resumir(serie({}))).toMatchObject({ valor: 5, periodo: null })
    const puntos = [punto('2026-12-17', 9), punto('2026-12-18', 7), punto('2026-12-19', null)]
    for (const tipo of ['stock', 'distintos', 'derivada']) {
      expect(resumir(serie({ tipo, series: [{ valor_dimension: null, puntos }] }))).toMatchObject({ valor: 7, periodo: '2026-12-18' })
    }
  })
  it('sin ningún dato es null, no cero', () => {
    expect(resumir(serie({ series: [{ valor_dimension: null, puntos: [punto('2026-12-19', null)] }] })).valor).toBeNull()
    expect(formatear(null, 'contactos')).toBe('—')
  })
  it('percentil por encima de la escala', () => {
    const puntos = [{ ...punto('2026-12-19', null), fuera_de_escala: true }]
    const r = resumir(serie({ tipo: 'derivada', series: [{ valor_dimension: null, puntos }] }))
    expect(formatear(r.valor, 'ms', r.fueraDeEscala)).toBe('> 10.000 ms')
  })
  it('avisos: incompleto, versiones mezcladas y cobertura', () => {
    expect(avisosDe(serie({}))).toEqual([])
    expect(avisosDe(serie({ cobertura_auditoria: 100 }))).toEqual([])
    const avisos = avisosDe(serie({ completo: false, version_mezclada: true, cobertura_auditoria: 97.9 })).join()
    expect(avisos).toContain('sin calcular')
    expect(avisos).toContain('definición cambió')
    expect(avisos).toContain('97,9%')
  })
  it('por empresa solo quedan las que se pueden abrir por empresa', () => {
    const cat = [def({}), def({ id: 'c', dimensiones: ['sociedad_id'] }), def({ id: 'p', pendiente: 'API-130' })]
    expect(consultables(cat, null).map((m) => m.id)).toEqual(['leads', 'c'])
    expect(consultables(cat, 's').map((m) => m.id)).toEqual(['c'])
  })
  it('avance de la migración', () => {
    const s = (valor_dimension: string, v: number) => ({ valor_dimension, puntos: [punto('2026-12-19', v)] })
    expect(avanceMigracion(datos([serie({ series: [s('api', 30), s('supabase', 10)] })]))).toEqual({ total: 40, directas: 10, porcentajeDirecto: 25 })
    expect(avanceMigracion(datos([serie({ series: [] })])).porcentajeDirecto).toBeNull()
  })
})

describe('estados de la vista', () => {
  it('cada tarjeta trae su definición', () => {
    const html = ver({ catalogo: [def({}), def({ id: 'p', definicion: 'Otra definición.', pendiente: 'API-130' })] })
    expect(html).toContain('Personas que dejaron sus datos.')
    expect(html).toContain('Otra definición.')
    expect(html).toContain('Todavía sin fuente')
  })
  it('cargando, y sin catálogo no hay números', () => {
    expect(ver({ datos: undefined, cargando: true })).toContain('Cargando')
    const sinCatalogo = ver({ catalogo: undefined })
    expect(sinCatalogo).toContain('Cargando')
    expect(sinCatalogo).not.toContain('Contactos')
  })
  it('error, con código de soporte', () => {
    const html = ver({ error: Object.assign(new Error('El rango máximo es de dos años'), { status: 422, code: 'business_rule', requestId: 'abcdef0123456789' }) })
    expect(html).toContain('dos años')
    expect(html).toContain('abcdef01')
    expect(html).toContain('Reintentar')
  })
  it('vacío e incompleto', () => {
    expect(ver({ datos: datos([serie({ calculado_at: null })], { calculado_at: null }) })).toContain('No hay métricas calculadas')
    expect(ver({ datos: datos([serie({ completo: false })], { completo: false }) })).toContain('rango está incompleto')
  })
})

describe('gráfico', () => {
  const s = (id: string, vs: (number | null)[]) => ({ id, nombre: id, color: '#000', puntos: vs.map((v, i) => punto(`2026-12-0${i + 1}`, v)) })
  const graf = (...series: ReturnType<typeof s>[]) =>
    renderToStaticMarkup(<GraficoSerie titulo="T" unidad="contactos" granularidad="dia" series={series} />)

  it('leyenda solo con dos series o más; tabla siempre', () => {
    expect(graf(s('uno', [1, 2]))).not.toContain('<ul')
    expect(graf(s('uno', [1, 2]), s('dos', [3, 4]))).toContain('<ul')
    expect(graf(s('uno', [1, 2]))).toContain('<table')
  })
  it('sin datos lo dice', () => expect(graf(s('uno', [null, null]))).toContain('Sin datos'))
  it('los huecos cortan la línea y el eje es redondo', () => {
    expect(tramos([1, 2, null, 3], (i) => i, (v) => v)).toEqual(['M0.0,1.0L1.0,2.0', 'M3.0,3.0'])
    expect([0, 3, 7, 10, 140].map(topeEje)).toEqual([1, 5, 10, 10, 200])
  })
})

it('consultar: parte en tandas de 20 ids y junta con el peor estado', async () => {
  h.get
    .mockResolvedValueOnce(datos([serie({ id: 'a' })], { calculado_at: '2026-12-21' }))
    .mockResolvedValueOnce(datos([serie({ id: 'b' })], { calculado_at: '2026-12-20', completo: false }))
  const ids = Array.from({ length: 21 }, (_, i) => `m${i}`)
  const r = await metricasService.consultar({ ids, desde: 'd', hasta: 'h', granularidad: 'mes', sociedadId: 's' })
  expect(r).toMatchObject({ completo: false, calculado_at: '2026-12-20', metricas: [{ id: 'a' }, { id: 'b' }] })
  expect(h.get).toHaveBeenCalledTimes(2)
  expect(h.get.mock.calls[1][0]).toBe('/superadmin/metricas?ids=m20&desde=d&hasta=h&granularidad=mes&sociedad_id=s')
})
