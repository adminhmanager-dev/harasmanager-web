import logoUrl from '../../assets/logo.png'
import { useDespertarStore } from '../../store/despertarStore'

/** Tapa la app sin desmontarla: lo que se estaba cargando en un formulario no se pierde. */
export default function PantallaDespertando() {
  const despertando = useDespertarStore((s) => s.despertando)
  if (!despertando) return null
  return (
    <div
      role="status"
      className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-app px-6 text-center"
    >
      <img src={logoUrl} alt="" className="h-24 w-24 rounded-2xl object-cover shadow-card" />
      <p className="mt-6 text-lg font-semibold text-text-primary">Cargando información…</p>
      <p className="mt-2 max-w-xs text-sm text-text-secondary">
        La primera vez puede tardar hasta un minuto. No hace falta que recargues la página.
      </p>
      <div className="mt-6 h-1.5 w-56 overflow-hidden rounded-full bg-brand-100" aria-hidden="true">
        <div
          className="h-full rounded-full bg-brand"
          style={{ animation: 'indeterminate 1.6s ease-in-out infinite' }}
        />
      </div>
    </div>
  )
}
