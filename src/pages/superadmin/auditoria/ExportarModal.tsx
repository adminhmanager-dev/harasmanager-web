import { useState } from 'react'
import { useEscapeClose } from '../../../hooks/useEscapeClose'
import { auditoriaService, MOTIVO_MINIMO, motivoValido, pideMotivo, type FiltrosAuditoria } from '../../../services/auditoriaService'
import ErrorCarga from '../ErrorCarga'
import { BOTON, CONTROL } from '../formato'

function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  URL.revokeObjectURL(url)
}

export default function ExportarModal({ filtros, onClose }: { filtros: FiltrosAuditoria; onClose: () => void }) {
  const [incluirDatos, setIncluirDatos] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [bajando, setBajando] = useState(false)
  const [error, setError] = useState<unknown>(null)
  useEscapeClose(onClose)

  const conMotivo = incluirDatos && pideMotivo(filtros.tabla)

  async function exportar(e: React.FormEvent) {
    e.preventDefault()
    setBajando(true)
    setError(null)
    try {
      descargar(await auditoriaService.exportar(filtros, { incluirDatos, motivo }), 'auditoria.csv')
      onClose()
    } catch (err) {
      setError(err)
      setBajando(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <form onSubmit={exportar} role="dialog" aria-label="Exportar auditoría" className="w-full max-w-md space-y-4 rounded-xl border border-zinc-700 bg-zinc-900 p-5">
        <h2 className="text-sm font-semibold text-zinc-100">Exportar auditoría</h2>
        <p className="text-xs text-zinc-400">
          Baja un CSV con lo que coincide con los filtros: hasta 5.000 registros sin datos o 1.000 con datos.
          Queda registrado quién lo bajó.
        </p>
        <label className="flex items-center gap-2 text-xs text-zinc-300">
          <input type="checkbox" checked={incluirDatos} onChange={(e) => setIncluirDatos(e.target.checked)} />
          Incluir los datos de antes y después (puede haber datos personales)
        </label>
        {conMotivo && (
          <textarea
            aria-label="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} rows={2}
            placeholder={`Motivo, mínimo ${MOTIVO_MINIMO} caracteres`} className={`${CONTROL} w-full`}
          />
        )}
        {Boolean(error) && <ErrorCarga error={error} />}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={BOTON}>Cancelar</button>
          <button type="submit" disabled={bajando || (conMotivo && !motivoValido(motivo))} className={BOTON}>
            {bajando ? 'Exportando…' : 'Exportar CSV'}
          </button>
        </div>
      </form>
    </div>
  )
}
