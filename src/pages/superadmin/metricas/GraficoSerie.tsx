// Líneas en el tiempo en SVG propio: es un chunk de pocos kB (se importa con `lazy`) y evita sumar una
// librería de gráficos para una sola forma.
import { useCallback, useId, useState } from 'react'
import type { Granularidad } from '../../../services/metricasService'
import { etiquetaPeriodo, formatear, topeEje, tramos } from './modelo'

export interface SerieGrafico {
  id: string
  nombre: string
  color: string
  puntos: { periodo: string; valor: number | null; completo: boolean; fuera_de_escala?: boolean }[]
}

interface Props {
  titulo: string
  unidad: string
  granularidad: Granularidad
  series: SerieGrafico[]
  alto?: number
}

const ANCHO_INICIAL = 600
const MARGEN = { arriba: 10, derecha: 8, abajo: 20, izquierda: 8 }

export default function GraficoSerie({ titulo, unidad, granularidad, series, alto = 120 }: Props) {
  const idTitulo = useId()
  const [foco, setFoco] = useState<number | null>(null)
  // El viewBox mide lo mismo que el contenedor: así textos y líneas tienen el mismo tamaño en todos.
  const [anchoTotal, setAnchoTotal] = useState(ANCHO_INICIAL)
  const medir = useCallback((caja: HTMLDivElement | null) => {
    if (!caja) return
    const observador = new ResizeObserver(() => { if (caja.clientWidth > 0) setAnchoTotal(caja.clientWidth) })
    observador.observe(caja)
    return () => observador.disconnect()
  }, [])
  const periodos = series[0]?.puntos.map((p) => p.periodo) ?? []
  const valores = series.flatMap((s) => s.puntos.map((p) => p.valor)).filter((v): v is number => v !== null)
  if (periodos.length === 0 || valores.length === 0) {
    return <p className="py-6 text-center text-xs text-zinc-500">Sin datos en este rango.</p>
  }

  const tope = topeEje(Math.max(...valores))
  const ancho = anchoTotal - MARGEN.izquierda - MARGEN.derecha
  const altura = alto - MARGEN.arriba - MARGEN.abajo
  const x = (i: number) => MARGEN.izquierda + (periodos.length === 1 ? ancho / 2 : (i * ancho) / (periodos.length - 1))
  const y = (v: number) => MARGEN.arriba + altura * (1 - v / tope)
  const mover = (delta: number) =>
    setFoco((f) => Math.min(periodos.length - 1, Math.max(0, (f ?? periodos.length - 1) + delta)))

  return (
    <div>
      {series.length > 1 && (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-400">
          {series.map((s) => (
            <li key={s.id} className="flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 rounded" style={{ background: s.color }} />
              {s.nombre}
            </li>
          ))}
        </ul>
      )}

      <div ref={medir} className="relative">
        <svg
          viewBox={`0 0 ${anchoTotal} ${alto}`}
          className="w-full rounded focus:outline-none focus-visible:ring-1 focus-visible:ring-zinc-500"
          role="img"
          aria-labelledby={idTitulo}
          tabIndex={0}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            const px = ((e.clientX - r.left) / r.width) * anchoTotal - MARGEN.izquierda
            setFoco(Math.min(periodos.length - 1, Math.max(0, Math.round((px / ancho) * (periodos.length - 1)))))
          }}
          onPointerLeave={() => setFoco(null)}
          onBlur={() => setFoco(null)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') mover(-1)
            if (e.key === 'ArrowRight') mover(1)
          }}
        >
          <title id={idTitulo}>{titulo}</title>
          {[0, tope].map((v) => (
            <line key={v} x1={MARGEN.izquierda} x2={anchoTotal - MARGEN.derecha} y1={y(v)} y2={y(v)} stroke="#3f3f46" strokeWidth={1} />
          ))}
          <text x={MARGEN.izquierda} y={y(tope) + 12} fontSize={11} fill="#a1a1aa">{formatear(tope, unidad === 'ms' ? '' : unidad)}</text>
          <text x={MARGEN.izquierda} y={alto - 5} fontSize={11} fill="#a1a1aa">{etiquetaPeriodo(periodos[0], granularidad)}</text>
          {periodos.length > 1 && (
            <text x={anchoTotal - MARGEN.derecha} y={alto - 5} fontSize={11} fill="#a1a1aa" textAnchor="end">
              {etiquetaPeriodo(periodos[periodos.length - 1], granularidad)}
            </text>
          )}
          {foco !== null && (
            <line x1={x(foco)} x2={x(foco)} y1={MARGEN.arriba} y2={MARGEN.arriba + altura} stroke="#71717a" strokeWidth={1} />
          )}
          {series.map((s) => (
            <g key={s.id}>
              {tramos(s.puntos.map((p) => p.valor), x, y).map((d) => (
                <path key={d} d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              ))}
              {s.puntos.map((p, i) => {
                const aislado = s.puntos[i - 1]?.valor == null && s.puntos[i + 1]?.valor == null
                if (p.valor === null || (i !== foco && !aislado)) return null
                return <circle key={p.periodo} cx={x(i)} cy={y(p.valor)} r={4} fill={s.color} stroke="#18181b" strokeWidth={2} />
              })}
            </g>
          ))}
        </svg>

        {foco !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 min-w-32 rounded border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-[11px] shadow-lg"
            style={foco < periodos.length / 2 ? { left: `calc(${(x(foco) / anchoTotal) * 100}% + 8px)` } : { right: `calc(${100 - (x(foco) / anchoTotal) * 100}% + 8px)` }}
          >
            <p className="text-zinc-500">{etiquetaPeriodo(periodos[foco], granularidad)}</p>
            {series.map((s) => {
              const p = s.puntos[foco]
              return (
                <p key={s.id} className="flex items-center gap-1.5 whitespace-nowrap">
                  {series.length > 1 && <span className="h-0.5 w-3 rounded" style={{ background: s.color }} />}
                  <strong className="text-zinc-100">{formatear(p.valor, unidad, p.fuera_de_escala)}</strong>
                  {series.length > 1 && <span className="text-zinc-400">{s.nombre}</span>}
                </p>
              )
            })}
            {series.some((s) => !s.puntos[foco].completo) && <p className="text-amber-400">Período incompleto</p>}
          </div>
        )}
      </div>

      <details className="mt-1 text-[11px] text-zinc-500">
        <summary className="cursor-pointer hover:text-zinc-300">Ver como tabla</summary>
        <div className="mt-1 max-h-48 overflow-auto">
          <table className="w-full tabular-nums">
            <thead>
              <tr>
                <th className="py-1 text-left font-medium">Período</th>
                {series.map((s) => <th key={s.id} className="py-1 text-right font-medium">{s.nombre}</th>)}
              </tr>
            </thead>
            <tbody className="text-zinc-300">
              {periodos.map((periodo, i) => (
                <tr key={periodo} className="border-t border-zinc-800">
                  <td className="py-1">
                    {etiquetaPeriodo(periodo, granularidad)}
                    {series.some((s) => !s.puntos[i].completo) && <span className="text-amber-400"> · incompleto</span>}
                  </td>
                  {series.map((s) => (
                    <td key={s.id} className="py-1 text-right">{formatear(s.puntos[i].valor, unidad, s.puntos[i].fuera_de_escala)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
