import type { CambioCampo } from '../../../services/auditoriaService'
import { filasDiff, mostrarValor, type FilaDiff } from './modelo'

function Tabla({ filas, antes, despues }: { filas: FilaDiff[]; antes: boolean; despues: boolean }) {
  return (
    <table className="w-full table-fixed text-xs">
      <thead className="text-zinc-500">
        <tr>
          <th className="py-1.5 pr-2 text-left font-medium">Campo</th>
          {antes && <th className="py-1.5 pr-2 text-left font-medium">Antes</th>}
          {despues && <th className="py-1.5 text-left font-medium">Después</th>}
        </tr>
      </thead>
      <tbody className="divide-y divide-zinc-800 align-top text-zinc-300">
        {filas.map((f) => (
          <tr key={f.campo}>
            <td className="break-words py-1.5 pr-2 font-mono text-[11px] text-zinc-400">{f.campo}</td>
            {f.protegido && antes && despues ? (
              <td colSpan={2} className="py-1.5 text-zinc-400">
                {f.cambio ? 'Cambió. El contenido clínico no se guarda en la auditoría.' : 'Sin cambios (contenido protegido).'}
              </td>
            ) : (
              <>
                {antes && <td className={`break-words py-1.5 pr-2 ${despues ? 'text-red-300' : ''}`}>{mostrarValor(f.antes)}</td>}
                {despues && <td className={`break-words py-1.5 ${antes ? 'text-emerald-300' : ''}`}>{mostrarValor(f.despues)}</td>}
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Alta: solo el después. Baja: solo el antes. Cambio: los dos, con lo que no cambió plegado. */
export default function DiffCampos({ operacion, cambios }: { operacion: string; cambios: CambioCampo[] }) {
  const { visibles, iguales } = filasDiff(operacion, cambios)
  const antes = operacion !== 'INSERT'
  const despues = operacion !== 'DELETE'
  return (
    <div className="space-y-3">
      {visibles.length === 0
        ? <p className="text-xs text-zinc-500">No cambió ningún campo.</p>
        : <Tabla filas={visibles} antes={antes} despues={despues} />}
      {iguales.length > 0 && (
        <details className="text-xs text-zinc-500">
          <summary className="cursor-pointer hover:text-zinc-300">{iguales.length} campos sin cambios</summary>
          <Tabla filas={iguales} antes={false} despues />
        </details>
      )}
    </div>
  )
}
