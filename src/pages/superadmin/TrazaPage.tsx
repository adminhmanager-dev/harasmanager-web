import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Spinner from '../../components/ui/Spinner'
import { useCarga } from '../../hooks/useCarga'
import { auditoriaService, leerCodigoSoporte, type AuditoriaItem, type Traza } from '../../services/auditoriaService'
import { superAdminService } from '../../services/superAdminService'
import PanelDetalle from './auditoria/PanelDetalle'
import TablaAuditoria from './auditoria/TablaAuditoria'
import ErrorCarga from './ErrorCarga'
import { fechaHora } from './formato'
import TablaEventos from './seguridad/TablaEventos'

export function TrazaVista({ traza, onVer }: { traza: Traza; onVer?: (i: AuditoriaItem) => void }) {
  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h2 className="text-sm font-medium text-zinc-200">Cambios ({traza.auditoria.length}{traza.truncado && '+'})</h2>
        {traza.truncado && <p className="text-xs text-amber-400">Hay más cambios de los que se muestran.</p>}
        {traza.auditoria.length > 0
          ? <TablaAuditoria items={traza.auditoria} onVer={onVer} sinTraza />
          : <p className="text-xs text-zinc-500">Este pedido no cambió datos.</p>}
      </section>
      <section className="space-y-2">
        <h2 className="text-sm font-medium text-zinc-200">Eventos de seguridad ({traza.eventos.length})</h2>
        {traza.eventos.length > 0
          ? <TablaEventos items={traza.eventos} sinTraza />
          : <p className="text-xs text-zinc-500">No dejó eventos.</p>}
      </section>
      {traza.jobs.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-medium text-zinc-200">Jobs</h2>
          <ul className="space-y-1 text-xs text-zinc-400">
            {traza.jobs.map((j) => (
              <li key={j.id}>
                {fechaHora(j.inicio)} · <span className="font-mono">{j.job}</span> · {j.estado}
                {j.filas_afectadas !== null && ` · ${j.filas_afectadas} filas`}
                {j.error_clase && <span className="text-red-300"> · {j.error_clase} {j.error_sqlstate}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export default function TrazaPage() {
  const { requestId = '' } = useParams()
  const id = superAdminService.conTrazabilidad() ? leerCodigoSoporte(requestId) : null
  const { datos, error, cargando, recargar } = useCarga(id, () => auditoriaService.traza(id ?? ''))
  const [abierto, setAbierto] = useState<AuditoriaItem | null>(null)

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <div>
          <Link to="/superadmin?tab=auditoria" className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300">
            <ArrowLeft size={13} />Auditoría
          </Link>
          <h1 className="mt-2 text-sm font-semibold">Traza de un pedido</h1>
          <p className="break-all font-mono text-[11px] text-zinc-500">{requestId}</p>
        </div>
        {!id ? (
          <p role="alert" className="text-xs text-amber-400">Ese código no es válido o la trazabilidad no está disponible en este entorno.</p>
        ) : error ? (
          <ErrorCarga error={error} onReintentar={recargar} />
        ) : cargando || !datos ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : (
          <TrazaVista traza={datos} onVer={setAbierto} />
        )}
      </main>
      {abierto && <PanelDetalle item={abierto} onVer={setAbierto} onClose={() => setAbierto(null)} />}
    </div>
  )
}
