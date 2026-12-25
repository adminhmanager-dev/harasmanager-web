import { useSearchParams } from 'react-router-dom'
import Spinner from '../../components/ui/Spinner'
import { useCarga } from '../../hooks/useCarga'
import { usePaginas } from '../../hooks/usePaginas'
import { seguridadService } from '../../services/seguridadService'
import { superAdminService } from '../../services/superAdminService'
import ErrorCarga from './ErrorCarga'
import { BOTON, CONTROL } from './formato'
import { leerFiltros, SEVERIDADES, TIPOS, type ClaveFiltro, type Evento } from './seguridad/modelo'
import SaludVista from './seguridad/SaludVista'
import TablaEventos from './seguridad/TablaEventos'
import VerificarRango from './seguridad/VerificarRango'

interface ListaProps {
  items: Evento[]
  cargando: boolean
  cargandoMas: boolean
  hayMas: boolean
  error: unknown
  cargarMas: () => void
  recargar: () => void
}

export function ListaEventos({ items, cargando, cargandoMas, hayMas, error, cargarMas, recargar }: ListaProps) {
  if (cargando) return <div className="flex justify-center py-16"><Spinner /></div>
  return (
    <div className="space-y-3">
      {items.length > 0 && <TablaEventos items={items} />}
      {error ? (
        <ErrorCarga error={error} onReintentar={items.length > 0 ? cargarMas : recargar} />
      ) : items.length === 0 ? (
        <p className="rounded-lg border border-zinc-800 py-12 text-center text-xs text-zinc-500">No hay eventos con estos filtros.</p>
      ) : hayMas && (
        <p className="flex items-center gap-3 text-[11px] text-zinc-500">
          <button onClick={cargarMas} disabled={cargandoMas} className={BOTON}>{cargandoMas ? 'Cargando…' : 'Cargar más'}</button>
          Los avisos de umbral miran solo los eventos cargados.
        </p>
      )}
    </div>
  )
}

export default function SeguridadTab() {
  const [params, setParams] = useSearchParams()
  const filtros = leerFiltros(params)
  const eventos = usePaginas(JSON.stringify(filtros), (cursor) => seguridadService.eventos(filtros, cursor))
  const salud = useCarga('salud', () => seguridadService.salud())
  const empresas = useCarga('empresas', () => superAdminService.getTodasEmpresas())

  function cambiar(clave: ClaveFiltro, valor: string) {
    const p = new URLSearchParams(params)
    if (valor) p.set(clave, valor)
    else p.delete(clave)
    setParams(p, { replace: true })
  }

  const opciones = (clave: ClaveFiltro, etiqueta: string, valores: [string, string][]) => (
    <select aria-label={etiqueta} value={filtros[clave] ?? ''} onChange={(e) => cambiar(clave, e.target.value)} className={CONTROL}>
      <option value="">{etiqueta}</option>
      {valores.map(([v, nombre]) => <option key={v} value={v}>{nombre}</option>)}
    </select>
  )

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-zinc-200">Salud del sistema</h2>
        {salud.error
          ? <ErrorCarga error={salud.error} onReintentar={salud.recargar} />
          : salud.datos ? <SaludVista salud={salud.datos} /> : <div className="flex justify-center py-8"><Spinner /></div>}
        <VerificarRango onVerificado={salud.recargar} />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-zinc-200">Eventos de seguridad</h2>
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" aria-label="Desde" value={filtros.desde ?? ''} onChange={(e) => cambiar('desde', e.target.value)} className={CONTROL} />
          <input type="date" aria-label="Hasta" value={filtros.hasta ?? ''} onChange={(e) => cambiar('hasta', e.target.value)} className={CONTROL} />
          {opciones('tipo', 'Todos los tipos', Object.entries(TIPOS))}
          {opciones('severidad', 'Toda severidad', Object.entries(SEVERIDADES).map(([k, s]) => [k, s.nombre]))}
          {opciones('sociedad_id', 'Todas las empresas', (empresas.datos ?? []).map((e) => [e.id, e.nombre]))}
          <input
            key={filtros.usuario_id ?? ''} aria-label="Id de usuario" placeholder="Id de usuario" defaultValue={filtros.usuario_id ?? ''}
            onBlur={(e) => { if (e.target.value.trim() !== (filtros.usuario_id ?? '')) cambiar('usuario_id', e.target.value.trim()) }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
            className={`${CONTROL} w-44`}
          />
        </div>
        <ListaEventos {...eventos} />
      </section>
    </div>
  )
}
