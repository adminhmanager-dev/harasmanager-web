import { useState } from 'react'
import { seguridadService, type VerificacionDia } from '../../../services/seguridadService'
import { formatFecha, hoyAR, sumarDias } from '../../../utils/fecha'
import ErrorCarga from '../ErrorCarga'
import { BOTON, CONTROL } from '../formato'

const ESTADOS: Record<VerificacionDia['estado'], string> = {
  ok: 'sin cambios',
  tardias: 'con filas que llegaron después del sello',
  faltante: 'sin sellar',
  alterado: 'ALTERADO: no coincide con el sello',
}

export function ResultadoVerificacion({ dias }: { dias: VerificacionDia[] }) {
  if (dias.length === 0) return <p className="text-xs text-zinc-500">No hay días para verificar en ese rango.</p>
  const raros = dias.filter((d) => d.estado !== 'ok')
  if (raros.length === 0) return <p className="text-xs text-emerald-400">Se verificaron {dias.length} días: todos coinciden con su sello.</p>
  return (
    <ul className="space-y-0.5 text-xs">
      {raros.map((d) => (
        <li key={d.dia} className={d.estado === 'alterado' ? 'font-semibold text-red-400' : 'text-amber-400'}>
          {formatFecha(d.dia)}: {ESTADOS[d.estado]}{d.tardias > 0 && ` (${d.tardias})`}
        </li>
      ))}
      {raros.length < dias.length && <li className="text-zinc-500">El resto de los días ({dias.length - raros.length}) coincide.</li>}
    </ul>
  )
}

export default function VerificarRango({ onVerificado }: { onVerificado: () => void }) {
  const ayer = sumarDias(hoyAR(), -1)
  const [desde, setDesde] = useState(sumarDias(ayer, -6))
  const [hasta, setHasta] = useState(ayer)
  const [corriendo, setCorriendo] = useState(false)
  const [dias, setDias] = useState<VerificacionDia[] | null>(null)
  const [error, setError] = useState<unknown>(null)

  async function verificar(e: React.FormEvent) {
    e.preventDefault()
    setCorriendo(true)
    setError(null)
    setDias(null)
    try {
      setDias(await seguridadService.verificar(desde, hasta))
      onVerificado()
    } catch (err) {
      setError(err)
    } finally {
      setCorriendo(false)
    }
  }

  return (
    <form onSubmit={verificar} className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <h3 className="text-xs font-medium text-zinc-300">Verificar que nadie tocó la auditoría</h3>
      <div className="flex flex-wrap items-center gap-2">
        <input type="date" required aria-label="Verificar desde" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} className={CONTROL} />
        <input type="date" required aria-label="Verificar hasta" value={hasta} min={desde} max={ayer} onChange={(e) => setHasta(e.target.value)} className={CONTROL} />
        <button type="submit" disabled={corriendo} className={BOTON}>{corriendo ? 'Verificando…' : 'Verificar rango'}</button>
        <span className="text-[11px] text-zinc-500">Hasta 31 días, una vez por minuto.</span>
      </div>
      {Boolean(error) && <ErrorCarga error={error} />}
      {dias && <ResultadoVerificacion dias={dias} />}
    </form>
  )
}
