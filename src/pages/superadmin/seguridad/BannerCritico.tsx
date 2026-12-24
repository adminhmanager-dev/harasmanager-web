import { ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCarga } from '../../../hooks/useCarga'
import { seguridadService } from '../../../services/seguridadService'
import { hoyAR, sumarDias } from '../../../utils/fecha'
import { fechaHora } from '../formato'
import { DIAS_AVISO_CRITICO, TIPOS, type Evento } from './modelo'

export function BannerCriticoVista({ eventos, hayMas, error }: { eventos: Evento[]; hayMas: boolean; error?: unknown }) {
  // Si no se pudo consultar hay que decirlo: el silencio se leería como "está todo bien".
  if (error) {
    return (
      <p role="alert" className="border-b border-amber-900/50 bg-amber-950/40 px-4 py-2 text-center text-xs text-amber-300">
        No se pudo comprobar si hay eventos de seguridad críticos.
      </p>
    )
  }
  if (eventos.length === 0) return null
  const [ultimo] = eventos
  const desde = sumarDias(hoyAR(), -DIAS_AVISO_CRITICO)
  return (
    <div role="alert" className="border-b border-red-800 bg-red-950 px-4 py-2.5 text-red-200">
      <p className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 text-xs">
        <ShieldAlert size={15} className="shrink-0" />
        <strong>{hayMas ? `Más de ${eventos.length}` : eventos.length} {eventos.length === 1 && !hayMas ? 'evento crítico' : 'eventos críticos'} de seguridad</strong>
        en los últimos {DIAS_AVISO_CRITICO} días. Último: {TIPOS[ultimo.tipo] ?? ultimo.tipo} ({fechaHora(ultimo.created_at)}).
        <Link to={`/superadmin?tab=seguridad&severidad=critica&desde=${desde}`} className="font-medium underline">Ver</Link>
      </p>
    </div>
  )
}

/** Va fuera de las pestañas. Se vuelve a consultar al cambiar de pestaña (`refresco`). */
export default function BannerCritico({ refresco }: { refresco: string }) {
  const { datos, error } = useCarga(refresco, () =>
    seguridadService.eventos({ severidad: 'critica', desde: sumarDias(hoyAR(), -DIAS_AVISO_CRITICO) }, null, 20))
  return <BannerCriticoVista eventos={datos?.items ?? []} hayMas={Boolean(datos?.siguiente)} error={error} />
}
