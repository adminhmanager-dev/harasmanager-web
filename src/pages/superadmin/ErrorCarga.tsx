import CodigoSoporte from '../../components/ui/CodigoSoporte'
import { codigoSoporte, mensajeError } from '../../utils/error'

export default function ErrorCarga({ error, onReintentar }: { error: unknown; onReintentar?: () => void }) {
  const codigo = codigoSoporte(error)
  return (
    <div role="alert" className="rounded border border-red-900/50 bg-red-950/40 px-4 py-3 text-xs text-red-300">
      {mensajeError(error, 'No se pudieron cargar los datos.')}
      {codigo && <CodigoSoporte codigo={codigo} />}
      {onReintentar && (
        <button onClick={onReintentar} className="ml-3 underline hover:text-red-200">Reintentar</button>
      )}
    </div>
  )
}
