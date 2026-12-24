import { useSearchParams } from 'react-router-dom'
import { useCarga } from '../../hooks/useCarga'
import { metricasService, type Granularidad } from '../../services/metricasService'
import { superAdminService } from '../../services/superAdminService'
import MetricasVista from './metricas/MetricasVista'
import { consultables, leerFiltros, PRESETS, rangoDe } from './metricas/modelo'

const CONTROL = 'rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-emerald-600 focus:outline-none'

export default function MetricasTab() {
  const [params, setParams] = useSearchParams()
  const filtros = leerFiltros(params)
  const { desde, hasta, granularidad, sociedadId } = filtros

  // Los filtros viven en la URL: el link abre la misma vista.
  function cambiar(cambios: Record<string, string | null>) {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries({ desde, hasta, ...cambios })) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    setParams(p, { replace: true })
  }

  const catalogo = useCarga('catalogo', () => metricasService.catalogo())
  const empresas = useCarga('empresas', () => superAdminService.getTodasEmpresas())
  const clave = catalogo.datos ? [desde, hasta, granularidad, sociedadId].join('|') : null
  const datos = useCarga(clave, () =>
    metricasService.consultar({
      ids: consultables(catalogo.datos ?? [], sociedadId).map((m) => m.id), desde, hasta, granularidad, sociedadId,
    }))
  const origenes = useCarga(sociedadId ? null : clave, () =>
    metricasService.consultar({ ids: ['escrituras_por_origen'], desde, hasta, granularidad, dimension: 'origen' }))

  const activo = PRESETS.find((d) => rangoDe(d).desde === desde && rangoDe(d).hasta === hasta)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((d) => (
          <button
            key={d}
            onClick={() => cambiar(rangoDe(d))}
            aria-pressed={activo === d}
            className={`rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
              activo === d ? 'border-zinc-500 bg-zinc-700 text-zinc-100' : 'border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {d === 365 ? '1 año' : `${d} días`}
          </button>
        ))}
        <input type="date" aria-label="Desde" value={desde} max={hasta} onChange={(e) => e.target.value && cambiar({ desde: e.target.value })} className={CONTROL} />
        <input type="date" aria-label="Hasta" value={hasta} min={desde} onChange={(e) => e.target.value && cambiar({ hasta: e.target.value })} className={CONTROL} />
        <select aria-label="Agrupar por" value={granularidad} onChange={(e) => cambiar({ granularidad: e.target.value as Granularidad })} className={CONTROL}>
          <option value="dia">Por día</option>
          <option value="semana">Por semana</option>
          <option value="mes">Por mes</option>
        </select>
        <select aria-label="Empresa" value={sociedadId ?? ''} onChange={(e) => cambiar({ sociedad_id: e.target.value || null })} className={CONTROL}>
          <option value="">Todas las empresas</option>
          {(empresas.datos ?? []).map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select>
      </div>

      <MetricasVista
        catalogo={catalogo.datos}
        datos={datos.datos}
        origenes={sociedadId ? null : origenes.datos}
        filtros={filtros}
        cargando={datos.cargando || origenes.cargando}
        error={catalogo.error ?? datos.error ?? origenes.error}
        onReintentar={() => { catalogo.recargar(); datos.recargar(); origenes.recargar() }}
      />
    </div>
  )
}
