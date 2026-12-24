import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LogOut, Building2, Users, Mail, Stethoscope, Activity, ChartLine, ScrollText, ShieldCheck } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import EmpresasTab from './EmpresasTab'
import UsuariosEmpresaTab from './UsuariosEmpresaTab'
import VeterinariosTab from './VeterinariosTab'
import LeadsTab from './LeadsTab'
import ActividadTab from './ActividadTab'
import MetricasTab from './MetricasTab'
import AuditoriaTab from './AuditoriaTab'
import SeguridadTab from './SeguridadTab'
import BannerCritico from './seguridad/BannerCritico'
import { leerTab, SOLO_API, type Tab } from './tabs'
import { superAdminService } from '../../services/superAdminService'

const ETIQUETAS = { metricas: 'Métricas', auditoria: 'Auditoría', seguridad: 'Seguridad y salud' } as const
const ICONOS = { metricas: <ChartLine size={13} />, auditoria: <ScrollText size={13} />, seguridad: <ShieldCheck size={13} /> } as const

export default function SuperAdminPage() {
  const { signOut } = useAuth()
  const [params, setParams] = useSearchParams()
  const conApi = superAdminService.conTrazabilidad()
  const tab = leerTab(params, conApi)
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState<string | null>(null)

  /** Cambiar de pestaña descarta los filtros de la anterior: cada una lee los suyos de la URL. */
  function setTab(nueva: Tab) {
    setParams({ tab: nueva })
  }

  function handleGestionarUsuarios(sociedadId: string) {
    setEmpresaSeleccionada(sociedadId)
    setTab('usuarios')
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-900">
        <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white font-bold text-sm">
              H
            </div>
            <div>
              <h1 className="text-sm font-semibold text-zinc-100 leading-tight">Panel SuperAdmin</h1>
              <p className="text-[11px] text-zinc-500">HarasManager</p>
            </div>
            <span className="rounded-md border border-emerald-700/50 bg-emerald-900/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300 ml-1">
              superadmin
            </span>
          </div>

          <button
            onClick={signOut}
            className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
          >
            <LogOut size={13} />
            Salir
          </button>
        </div>
      </header>

      {conApi && <BannerCritico refresco={tab} />}

      {/* Tabs */}
      <div className="border-b border-zinc-800 bg-zinc-900">
        <div className="mx-auto max-w-6xl px-4 flex gap-1 overflow-x-auto">
          <TabButton
            active={tab === 'empresas'}
            icon={<Building2 size={13} />}
            label="Empresas"
            onClick={() => setTab('empresas')}
          />
          <TabButton
            active={tab === 'usuarios'}
            icon={<Users size={13} />}
            label="Usuarios"
            onClick={() => setTab('usuarios')}
          />
          <TabButton
            active={tab === 'veterinarios'}
            icon={<Stethoscope size={13} />}
            label="Veterinarios"
            onClick={() => setTab('veterinarios')}
          />
          <TabButton
            active={tab === 'actividad'}
            icon={<Activity size={13} />}
            label="Actividad"
            onClick={() => setTab('actividad')}
          />
          <TabButton
            active={tab === 'leads'}
            icon={<Mail size={13} />}
            label="Leads"
            onClick={() => setTab('leads')}
          />
          {conApi && SOLO_API.map((t) => (
            <TabButton
              key={t}
              active={tab === t}
              icon={ICONOS[t]}
              label={ETIQUETAS[t]}
              onClick={() => setTab(t)}
            />
          ))}
        </div>
      </div>

      {/* Contenido */}
      <main className="mx-auto max-w-6xl px-4 py-6">
        {tab === 'empresas' && (
          <EmpresasTab onGestionarUsuarios={handleGestionarUsuarios} />
        )}
        {tab === 'usuarios' && (
          <UsuariosEmpresaTab sociedadIdInicial={empresaSeleccionada} />
        )}
        {tab === 'veterinarios' && <VeterinariosTab />}
        {tab === 'actividad' && <ActividadTab />}
        {tab === 'leads' && <LeadsTab />}
        {tab === 'metricas' && <MetricasTab />}
        {tab === 'auditoria' && <AuditoriaTab />}
        {tab === 'seguridad' && <SeguridadTab />}
      </main>
    </div>
  )
}

function TabButton({ active, icon, label, onClick }: {
  active: boolean
  icon: React.ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 whitespace-nowrap px-4 py-3 text-xs font-medium border-b-2 transition-colors ${
        active
          ? 'border-emerald-500 text-emerald-400'
          : 'border-transparent text-zinc-500 hover:text-zinc-300'
      }`}
    >
      {icon}
      {label}
    </button>
  )
}
