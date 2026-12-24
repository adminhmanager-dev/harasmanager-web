import { lazy, Suspense } from 'react'
import { AlertTriangle } from 'lucide-react'
import CodigoSoporte from '../../../components/ui/CodigoSoporte'
import Spinner from '../../../components/ui/Spinner'
import Tooltip from '../../../components/ui/Tooltip'
import type { MetricaDef, MetricaSerie, MetricasOut } from '../../../services/metricasService'
import { codigoSoporte, mensajeError } from '../../../utils/error'
import { avanceMigracion, avisosDe, etiquetaPeriodo, formatear, ORIGENES, resumir, type Filtros } from './modelo'

// Chunk aparte: el gráfico no pesa en la carga inicial ni en el resto del panel.
const GraficoSerie = lazy(() => import('./GraficoSerie'))

const GRUPOS = [
  { id: 'uso', nombre: 'Uso' },
  { id: 'negocio', nombre: 'Negocio' },
  { id: 'operacion', nombre: 'Operación' },
] as const

// Se muestra en su propio bloque, abierta por origen; el histograma es la fuente de los percentiles.
const FUERA_DE_TARJETAS = new Set(['escrituras_por_origen', 'latencia_histograma'])
const AZUL = '#338ced'

const fechaHora = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })

export function ErrorCarga({ error, onReintentar }: { error: unknown; onReintentar?: () => void }) {
  const codigo = codigoSoporte(error)
  return (
    <div role="alert" className="rounded border border-red-900/50 bg-red-950/40 px-4 py-3 text-xs text-red-300">
      {mensajeError(error, 'No se pudieron cargar los datos.')}
      {codigo && <CodigoSoporte codigo={codigo} />}
      {onReintentar && (
        <button onClick={onReintentar} className="ml-3 underline hover:text-red-200">Reintentar</button>
      )}
    </div>
  )
}

function Avisos({ avisos }: { avisos: string[] }) {
  if (avisos.length === 0) return null
  return (
    <ul className="space-y-0.5 text-[11px] leading-snug text-amber-400">
      {avisos.map((a) => (
        <li key={a} className="flex gap-1.5"><AlertTriangle size={12} className="mt-0.5 shrink-0" />{a}</li>
      ))}
    </ul>
  )
}

export function TarjetaMetrica({ def, serie, filtros }: { def: MetricaDef; serie?: MetricaSerie; filtros: Filtros }) {
  const resumen = serie && resumir(serie)
  return (
    <section className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-900 p-4" aria-label={def.nombre}>
      <h3 className="flex items-center gap-1.5 text-xs font-medium text-zinc-400" title={def.definicion}>
        {def.nombre}
        <Tooltip text={def.definicion} />
      </h3>
      {def.pendiente ? (
        <p className="text-xs text-zinc-500">Todavía sin fuente de datos ({def.pendiente}).</p>
      ) : !serie || !resumen ? (
        <p className="text-xs text-zinc-500">No se puede ver por empresa.</p>
      ) : (
        <>
          <p>
            <span className="text-2xl font-semibold text-zinc-100">{formatear(resumen.valor, def.unidad, resumen.fueraDeEscala)}</span>
            <span className="ml-1.5 text-[11px] text-zinc-500">
              {def.unidad !== '%' && def.unidad !== 'ms' && `${def.unidad} · `}
              {resumen.periodo
                ? etiquetaPeriodo(resumen.periodo, filtros.granularidad)
                : resumen.valor === null ? 'sin datos en este rango' : 'total del rango'}
            </span>
          </p>
          {resumen.valor !== null && (
            <Suspense fallback={<div className="h-28" />}>
              <GraficoSerie
                titulo={def.nombre}
                unidad={def.unidad}
                granularidad={filtros.granularidad}
                series={[{ id: def.id, nombre: def.nombre, color: AZUL, puntos: serie.series[0].puntos }]}
              />
            </Suspense>
          )}
          <Avisos avisos={avisosDe(serie)} />
          <p className="text-[10px] text-zinc-600">
            {serie.calculado_at ? `Calculado el ${fechaHora(serie.calculado_at)}` : 'Todavía no se calculó'}
          </p>
        </>
      )}
    </section>
  )
}

export function AvanceMigracion({ def, datos, filtros }: { def: MetricaDef; datos: MetricasOut; filtros: Filtros }) {
  const serie = datos.metricas[0]
  const { total, directas, porcentajeDirecto } = avanceMigracion(datos)
  const presentes = ORIGENES.flatMap((o) => {
    const s = serie?.series.find((x) => x.valor_dimension === o.id)
    return s ? [{ ...o, puntos: s.puntos }] : []
  })
  return (
    <section className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-900 p-4" aria-label="Avance de la migración">
      <h2 className="flex items-center gap-1.5 text-sm font-medium text-zinc-200" title={def.definicion}>
        Avance de la migración <Tooltip text={def.definicion} />
      </h2>
      {porcentajeDirecto === null ? (
        <p className="text-xs text-zinc-500">No hay escrituras registradas en este rango.</p>
      ) : (
        <>
          <p>
            <span className="text-2xl font-semibold text-zinc-100">{formatear(porcentajeDirecto, '%')}</span>
            <span className="ml-1.5 text-[11px] text-zinc-500">
              de las escrituras todavía va directo a Supabase ({formatear(directas, '')} de {formatear(total, '')}).
              Tiene que llegar a 0 antes de cortar ese acceso.
            </span>
          </p>
          <Suspense fallback={<div className="h-40" />}>
            <GraficoSerie titulo="Escrituras por origen" unidad={def.unidad} granularidad={filtros.granularidad} series={presentes} alto={170} />
          </Suspense>
        </>
      )}
      {serie && <Avisos avisos={avisosDe(serie)} />}
    </section>
  )
}

interface Props {
  catalogo: MetricaDef[] | undefined
  datos: MetricasOut | undefined
  /** `null`: no aplica con estos filtros (por empresa no se puede abrir por origen). */
  origenes: MetricasOut | undefined | null
  filtros: Filtros
  cargando: boolean
  error: unknown
  onReintentar: () => void
}

export default function MetricasVista({ catalogo, datos, origenes, filtros, cargando, error, onReintentar }: Props) {
  if (error) return <ErrorCarga error={error} onReintentar={onReintentar} />
  // Sin catálogo no hay números: ningún KPI se muestra sin su definición.
  if (!catalogo || !datos) return <div className="flex justify-center py-16"><Spinner /></div>

  const series = new Map(datos.metricas.map((m) => [m.id, m]))
  const defOrigenes = catalogo.find((m) => m.id === 'escrituras_por_origen')
  const nadaCalculado = datos.metricas.every((m) => m.calculado_at === null)

  return (
    <div className={`space-y-8 transition-opacity ${cargando ? 'opacity-50' : ''}`} aria-busy={cargando}>
      <p className="text-[11px] text-zinc-500">
        {datos.calculado_at ? `Datos calculados al ${fechaHora(datos.calculado_at)}.` : 'Hay métricas que todavía no se calcularon.'}
        {!datos.completo && <span className="text-amber-400"> El rango está incompleto: hay días sin calcular.</span>}
      </p>

      {nadaCalculado ? (
        <p className="rounded-lg border border-zinc-800 py-12 text-center text-xs text-zinc-500">
          No hay métricas calculadas para este rango. Se calculan una vez por día, al cierre.
        </p>
      ) : (
        <>
          {defOrigenes && origenes && <AvanceMigracion def={defOrigenes} datos={origenes} filtros={filtros} />}
          {GRUPOS.map((g) => (
            <div key={g.id} className="space-y-3">
              <h2 className="text-sm font-medium text-zinc-200">{g.nombre}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {catalogo
                  .filter((m) => m.grupo === g.id && !FUERA_DE_TARJETAS.has(m.id))
                  .map((m) => <TarjetaMetrica key={m.id} def={m} serie={series.get(m.id)} filtros={filtros} />)}
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
