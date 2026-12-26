import { Wrench } from 'lucide-react'
import { useMantenimientoStore } from '../../store/mantenimientoStore'

export default function AvisoMantenimiento() {
  const soloLectura = useMantenimientoStore((s) => s.soloLectura)
  if (!soloLectura) return null
  return (
    <div
      role="status"
      className="flex shrink-0 items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 md:mb-3 md:rounded-2xl md:border"
    >
      <Wrench size={16} className="shrink-0" />
      <span>Estamos haciendo mantenimiento. Podés consultar todo, pero por un rato no se pueden guardar cambios.</span>
    </div>
  )
}
