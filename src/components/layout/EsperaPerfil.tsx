import { useAuth } from '../../hooks/useAuth'
import { codigoSoporte, mensajeError } from '../../utils/error'
import CodigoSoporte from '../ui/CodigoSoporte'
import Spinner from '../ui/Spinner'

/** Lo que se ve con sesión pero sin perfil: cargando, o por qué no se pudo cargar y cómo seguir. */
export default function EsperaPerfil() {
  const { errorPerfil, reintentarPerfil, signOut } = useAuth()

  if (!errorPerfil) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Spinner size="lg" />
      </div>
    )
  }

  const codigo = codigoSoporte(errorPerfil)
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div role="alert" className="w-full max-w-sm text-center text-zinc-100">
        <h1 className="text-lg font-semibold">No pudimos cargar tu cuenta</h1>
        <p className="mt-2 text-sm text-zinc-400">{mensajeError(errorPerfil, 'Probá de nuevo en unos minutos.')}</p>
        {codigo && <div className="flex justify-center text-zinc-400"><CodigoSoporte codigo={codigo} /></div>}
        <div className="mt-6 flex justify-center gap-3">
          <button
            type="button"
            onClick={reintentarPerfil}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-500"
          >
            Reintentar
          </button>
          <button
            type="button"
            onClick={signOut}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 transition hover:bg-zinc-800"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  )
}
