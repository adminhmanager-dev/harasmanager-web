import { CircleCheck, CircleX, TriangleAlert } from 'lucide-react'
import type { Salud } from '../../../services/seguridadService'
import { formatFecha } from '../../../utils/fecha'
import { fechaHora } from '../formato'

const numero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 })
const duracion = (ms: number) => (ms < 1000 ? `${ms} ms` : `${numero.format(ms / 1000)} s`)

type Nivel = 'bien' | 'atencion' | 'mal'
const ICONO = {
  bien: <CircleCheck size={14} className="text-emerald-400" aria-label="Bien" />,
  atencion: <TriangleAlert size={14} className="text-amber-400" aria-label="Atención" />,
  mal: <CircleX size={14} className="text-red-400" aria-label="Mal" />,
}

function Dato({ titulo, valor, detalle, nivel }: { titulo: string; valor: string; detalle: string; nivel?: Nivel }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <h3 className="flex items-center gap-1.5 text-xs font-medium text-zinc-400">{titulo}{nivel && ICONO[nivel]}</h3>
      <p className="mt-1 text-xl font-semibold text-zinc-100">{valor}</p>
      <p className="mt-0.5 text-[11px] text-zinc-500">{detalle}</p>
    </div>
  )
}

function detalleSello(s: Salud['sello']): string {
  const problemas =
    s.dias_con_problemas === null ? 'Nunca se verificó'
      : s.dias_con_problemas === 0 ? 'Sin problemas' : `${s.dias_con_problemas} días con problemas`
  const cuando = s.ultima_verificacion ? ` al ${fechaHora(s.ultima_verificacion)}` : ''
  return `${problemas}${cuando}${s.al_dia ? '' : ' · atrasado'}`
}

export default function SaludVista({ salud }: { salud: Salud }) {
  const { ultima_hora: h, sello } = salud
  const nivelSello: Nivel = sello.dias_con_problemas ? 'mal' : sello.al_dia && sello.dias_con_problemas === 0 ? 'bien' : 'atencion'
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Dato
          titulo="Errores del servidor" valor={h.tasa_5xx === null ? '—' : `${numero.format(h.tasa_5xx)}%`}
          detalle={h.requests === 0 ? 'Sin pedidos en la última hora' : `de ${numero.format(h.requests)} pedidos en la última hora`}
          nivel={h.tasa_5xx === null ? undefined : h.tasa_5xx > 0 ? 'atencion' : 'bien'}
        />
        <Dato
          titulo="Respuesta p95" valor={h.p95_fuera_de_escala ? '> 10 s' : h.p95_ms === null ? '—' : `≤ ${duracion(h.p95_ms)}`}
          detalle="95 de cada 100 pedidos de la última hora"
        />
        <Dato
          titulo="Sello de auditoría" valor={sello.ultimo_dia ? formatFecha(sello.ultimo_dia) : 'Nunca'} nivel={nivelSello}
          detalle={detalleSello(sello)}
        />
        <Dato
          titulo="Cobertura de auditoría" valor={`${numero.format(salud.cobertura_auditoria)}%`}
          nivel={salud.triggers_faltantes.length > 0 ? 'mal' : 'bien'}
          detalle={salud.triggers_faltantes.length > 0 ? `Faltan: ${salud.triggers_faltantes.join(', ')}` : 'Todas las tablas auditadas'}
        />
      </div>

      <div className="overflow-x-auto rounded-lg border border-zinc-800">
        <table className="w-full text-xs">
          <thead className="bg-zinc-900 text-zinc-500">
            <tr>
              {['Job', 'Última corrida', 'Duración', 'Estado', 'Fallas en 7 días'].map((t) => (
                <th key={t} className="px-3 py-2.5 text-left font-medium">{t}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800 text-zinc-300">
            {salud.jobs.map((j) => (
              <tr key={j.job}>
                <td className="px-3 py-2 font-mono text-[11px]">{j.job}</td>
                <td className="px-3 py-2">{j.ultima_corrida ? fechaHora(j.ultima_corrida) : '—'}</td>
                <td className="px-3 py-2">{j.duracion_ms === null ? '—' : duracion(j.duracion_ms)}</td>
                <td className="px-3 py-2">
                  <span className="flex items-center gap-1.5">
                    {j.estado === null ? ICONO.atencion : j.estado === 'ok' ? ICONO.bien : ICONO.mal}
                    {j.estado ?? 'nunca corrió'}
                  </span>
                </td>
                <td className={`px-3 py-2 ${j.fallidas_7d > 0 ? 'text-amber-400' : 'text-zinc-500'}`}>{j.fallidas_7d}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-zinc-600">
        Versión {salud.version ?? 'desconocida'} · base en revisión {salud.revision_alembic ?? 'desconocida'}
      </p>
    </div>
  )
}
