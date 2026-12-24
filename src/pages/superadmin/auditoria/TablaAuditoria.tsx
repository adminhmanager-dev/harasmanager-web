import { Link } from 'react-router-dom'
import type { AuditoriaItem } from '../../../services/auditoriaService'
import { fechaHora } from '../formato'
import { OPERACIONES, ORIGENES, quien } from './modelo'

interface Props {
  items: AuditoriaItem[]
  onVer?: (item: AuditoriaItem) => void
  /** En la vista de una traza el link a la traza sobra. */
  sinTraza?: boolean
}

export default function TablaAuditoria({ items, onVer, sinTraza }: Props) {
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-800">
      <table className="w-full text-xs">
        <thead className="bg-zinc-900 text-zinc-500">
          <tr>
            {['Cuándo', 'Quién', 'Qué', 'Campos', 'Origen', ''].map((t) => (
              <th key={t} className="px-3 py-2.5 text-left font-medium">{t}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800 align-top">
          {items.map((i) => (
            <tr key={i.id} className="hover:bg-zinc-900/60">
              <td className="whitespace-nowrap px-3 py-2.5 text-zinc-400">{fechaHora(i.created_at)}</td>
              <td className="px-3 py-2.5 text-zinc-300">{quien(i)}</td>
              <td className="px-3 py-2.5">
                <span className="text-zinc-200">{OPERACIONES[i.operacion] ?? i.operacion}</span>
                <span className="ml-1.5 font-mono text-[11px] text-zinc-500">{i.tabla}</span>
              </td>
              <td className="max-w-56 break-words px-3 py-2.5 text-zinc-500">{i.campos?.join(', ') ?? '—'}</td>
              <td className="whitespace-nowrap px-3 py-2.5 text-zinc-400">
                {ORIGENES[i.origen ?? ''] ?? '—'}
                {i.sin_rls && <span className="ml-1.5 text-amber-400" title={i.sin_rls}>sin RLS</span>}
              </td>
              <td className="whitespace-nowrap px-3 py-2.5 text-right">
                {onVer && <button onClick={() => onVer(i)} className="text-emerald-400 hover:underline">Ver detalle</button>}
                {!sinTraza && i.request_id && (
                  <Link to={`/superadmin/trazas/${i.request_id}`} className="ml-3 text-zinc-400 hover:underline">Traza</Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
