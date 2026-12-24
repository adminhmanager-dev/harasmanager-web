import { useState } from 'react'
import { X } from 'lucide-react'
import Spinner from '../../../components/ui/Spinner'
import { useCarga } from '../../../hooks/useCarga'
import { useEscapeClose } from '../../../hooks/useEscapeClose'
import { usePaginas } from '../../../hooks/usePaginas'
import { auditoriaService, MOTIVO_MINIMO, motivoValido, pideMotivo, type AuditoriaItem } from '../../../services/auditoriaService'
import ErrorCarga from '../ErrorCarga'
import { BOTON, CONTROL, fechaHora } from '../formato'
import DiffCampos from './DiffCampos'
import { OPERACIONES, quien } from './modelo'

function LineaDeTiempo({ tabla, registroId, actual, onVer }: {
  tabla: string; registroId: string; actual: string; onVer: (i: AuditoriaItem) => void
}) {
  const p = usePaginas(`${tabla}/${registroId}`, (c) => auditoriaService.lineaDeTiempo(tabla, registroId, c))
  if (p.cargando) return <Spinner size="sm" />
  return (
    <div className="space-y-2">
      <ol className="space-y-1 border-l border-zinc-700 pl-3 text-xs">
        {p.items.map((i) => (
          <li key={i.id}>
            <button
              onClick={() => onVer(i)}
              disabled={i.id === actual}
              className="text-left text-zinc-400 enabled:hover:text-zinc-100 disabled:font-medium disabled:text-zinc-100"
            >
              {fechaHora(i.created_at)} · {OPERACIONES[i.operacion] ?? i.operacion} · {quien(i)}
              {i.campos && <span className="text-zinc-500"> · {i.campos.join(', ')}</span>}
            </button>
          </li>
        ))}
      </ol>
      {Boolean(p.error) && <ErrorCarga error={p.error} onReintentar={p.recargar} />}
      {p.hayMas && <button onClick={p.cargarMas} disabled={p.cargandoMas} className={BOTON}>Cargar más</button>}
    </div>
  )
}

/** El motivo se pide antes de traer los datos: hasta que no se confirma no sale ningún pedido. */
export function PedirMotivo({ onConfirmar }: { onConfirmar: (motivo: string) => void }) {
  const [motivo, setMotivo] = useState('')
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (motivoValido(motivo)) onConfirmar(motivo.trim()) }}
      className="space-y-2"
    >
      <label className="block text-xs text-zinc-400" htmlFor="motivo">
        Este registro puede tener datos personales. ¿Por qué lo necesitás ver? Queda registrado.
      </label>
      <textarea
        id="motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} rows={2} autoFocus
        placeholder={`Mínimo ${MOTIVO_MINIMO} caracteres`} className={`${CONTROL} w-full`}
      />
      <button type="submit" disabled={!motivoValido(motivo)} className={BOTON}>Ver los datos</button>
    </form>
  )
}

function Detalle({ item, motivo }: { item: AuditoriaItem; motivo: string }) {
  const { datos, error, cargando, recargar } = useCarga(`${item.id}|${motivo}`, () => auditoriaService.detalle(item, motivo))
  if (error) return <ErrorCarga error={error} onReintentar={recargar} />
  if (cargando || !datos) return <Spinner size="sm" />
  return <DiffCampos operacion={datos.operacion} cambios={datos.cambios} />
}

interface Props {
  item: AuditoriaItem
  onVer: (item: AuditoriaItem) => void
  onClose: () => void
}

export default function PanelDetalle({ item, onVer, onClose }: Props) {
  // El motivo vale para el registro que se está mirando, no para el siguiente.
  const [confirmado, setConfirmado] = useState<{ id: string; motivo: string } | null>(null)
  const [verLinea, setVerLinea] = useState(false)
  useEscapeClose(onClose)

  const motivo = pideMotivo(item.tabla) ? (confirmado?.id === item.id ? confirmado.motivo : null) : ''
  return (
    <aside
      role="dialog" aria-label="Detalle del cambio"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-lg space-y-5 overflow-y-auto border-l border-zinc-700 bg-zinc-900 p-5 shadow-2xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">
            {OPERACIONES[item.operacion] ?? item.operacion} en <span className="font-mono">{item.tabla}</span>
          </h2>
          <p className="mt-0.5 text-[11px] text-zinc-500">{fechaHora(item.created_at)} · {quien(item)}</p>
          {item.registro_id && <p className="break-all font-mono text-[11px] text-zinc-600">{item.registro_id}</p>}
        </div>
        <button onClick={onClose} aria-label="Cerrar" className="text-zinc-500 hover:text-zinc-200"><X size={16} /></button>
      </div>

      {motivo === null
        ? <PedirMotivo key={item.id} onConfirmar={(m) => setConfirmado({ id: item.id, motivo: m })} />
        : <Detalle item={item} motivo={motivo} />}

      {item.registro_id && (verLinea
        ? (
          <section className="space-y-2">
            <h3 className="text-xs font-medium text-zinc-300">Línea de tiempo del registro</h3>
            <LineaDeTiempo tabla={item.tabla} registroId={item.registro_id} actual={item.id} onVer={onVer} />
          </section>
        )
        : <button onClick={() => setVerLinea(true)} className={BOTON}>Ver línea de tiempo del registro</button>)}
    </aside>
  )
}
