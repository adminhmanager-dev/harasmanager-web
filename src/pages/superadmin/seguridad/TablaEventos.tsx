import { AlertTriangle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fechaHora } from '../formato'
import { eventosSobreUmbral, SEVERIDADES, TIPOS, type Evento } from './modelo'

export default function TablaEventos({ items, sinTraza }: { items: Evento[]; sinTraza?: boolean }) {
  const marcados = eventosSobreUmbral(items)
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-800">
      <table className="w-full text-xs">
        <thead className="bg-zinc-900 text-zinc-500">
          <tr>
            {['Cuándo', 'Evento', 'Severidad', 'Quién', 'Pedido', ''].map((t) => (
              <th key={t} className="px-3 py-2.5 text-left font-medium">{t}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-800 align-top">
          {items.map((e) => {
            const razon = marcados.get(e.id)
            return (
              <tr key={e.id} className={razon ? 'bg-amber-950/30' : 'hover:bg-zinc-900/60'}>
                <td className="whitespace-nowrap px-3 py-2.5 text-zinc-400">{fechaHora(e.created_at)}</td>
                <td className="px-3 py-2.5 text-zinc-200">
                  {TIPOS[e.tipo] ?? e.tipo}
                  {e.repeticiones > 1 && <span className="ml-1.5 text-zinc-500">× {e.repeticiones}</span>}
                  {razon && <p className="mt-0.5 flex items-center gap-1 text-[11px] text-amber-400"><AlertTriangle size={11} />{razon}</p>}
                </td>
                <td className={`px-3 py-2.5 ${SEVERIDADES[e.severidad].clase}`}>{SEVERIDADES[e.severidad].nombre}</td>
                <td className="px-3 py-2.5 text-zinc-400">{e.usuario_email ?? e.usuario_id ?? e.ip_prefijo ?? '—'}</td>
                <td className="px-3 py-2.5 font-mono text-[11px] text-zinc-500">
                  {e.ruta ? `${e.metodo ?? ''} ${e.ruta}${e.status ? ` → ${e.status}` : ''}` : '—'}
                </td>
                <td className="px-3 py-2.5 text-right">
                  {!sinTraza && e.request_id && (
                    <Link to={`/superadmin/trazas/${e.request_id}`} className="text-emerald-400 hover:underline">Traza</Link>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
