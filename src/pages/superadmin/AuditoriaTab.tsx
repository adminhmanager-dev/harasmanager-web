import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Download, Search } from 'lucide-react'
import Spinner from '../../components/ui/Spinner'
import { useCarga } from '../../hooks/useCarga'
import { usePaginas } from '../../hooks/usePaginas'
import { auditoriaService, leerCodigoSoporte, TABLAS_AUDITADAS, type AuditoriaItem } from '../../services/auditoriaService'
import { superAdminService } from '../../services/superAdminService'
import ExportarModal from './auditoria/ExportarModal'
import { leerFiltros, OPERACIONES, ORIGENES, type ClaveFiltro } from './auditoria/modelo'
import PanelDetalle from './auditoria/PanelDetalle'
import TablaAuditoria from './auditoria/TablaAuditoria'
import ErrorCarga from './ErrorCarga'
import { BOTON, CONTROL } from './formato'

function BuscarTraza() {
  const navigate = useNavigate()
  const [texto, setTexto] = useState('')
  const [invalido, setInvalido] = useState(false)
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        const id = leerCodigoSoporte(texto)
        if (id) navigate(`/superadmin/trazas/${id}`)
        else setInvalido(true)
      }}
    >
      <input
        aria-label="Código de soporte" value={texto} placeholder="Pegá un código de soporte completo"
        onChange={(e) => { setTexto(e.target.value); setInvalido(false) }} className={`${CONTROL} w-80 font-mono`}
      />
      <button type="submit" disabled={!texto.trim()} className={BOTON}><Search size={13} />Ver traza</button>
      {invalido && (
        <p role="alert" className="text-xs text-amber-400">
          Hace falta el código completo (32 caracteres): el botón de copiar del mensaje de error lo copia entero.
        </p>
      )}
    </form>
  )
}

export default function AuditoriaTab() {
  const [params, setParams] = useSearchParams()
  const filtros = leerFiltros(params)
  const [abierto, setAbierto] = useState<AuditoriaItem | null>(null)
  const [exportando, setExportando] = useState(false)
  const lista = usePaginas(JSON.stringify(filtros), (cursor) => auditoriaService.listar(filtros, cursor))
  const empresas = useCarga('empresas', () => superAdminService.getTodasEmpresas())

  function cambiar(clave: ClaveFiltro, valor: string) {
    const p = new URLSearchParams(params)
    if (valor) p.set(clave, valor)
    else p.delete(clave)
    setParams(p, { replace: true })
  }

  const texto = (clave: 'registro_id' | 'usuario_id', etiqueta: string) => (
    <input
      key={`${clave}:${filtros[clave] ?? ''}`} aria-label={etiqueta} placeholder={etiqueta} defaultValue={filtros[clave] ?? ''}
      onBlur={(e) => { if (e.target.value.trim() !== (filtros[clave] ?? '')) cambiar(clave, e.target.value.trim()) }}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
      className={`${CONTROL} w-44`}
    />
  )
  const opciones = (clave: ClaveFiltro, etiqueta: string, valores: [string, string][]) => (
    <select aria-label={etiqueta} value={filtros[clave] ?? ''} onChange={(e) => cambiar(clave, e.target.value)} className={CONTROL}>
      <option value="">{etiqueta}</option>
      {valores.map(([v, nombre]) => <option key={v} value={v}>{nombre}</option>)}
    </select>
  )

  return (
    <div className="space-y-4">
      <BuscarTraza />

      <div className="flex flex-wrap items-center gap-2">
        <input type="date" aria-label="Desde" value={filtros.desde ?? ''} onChange={(e) => cambiar('desde', e.target.value)} className={CONTROL} />
        <input type="date" aria-label="Hasta" value={filtros.hasta ?? ''} onChange={(e) => cambiar('hasta', e.target.value)} className={CONTROL} />
        {opciones('tabla', 'Todas las tablas', TABLAS_AUDITADAS.map((t) => [t, t]))}
        {opciones('operacion', 'Toda operación', Object.entries(OPERACIONES))}
        {opciones('origen', 'Todo origen', Object.entries(ORIGENES))}
        {opciones('sociedad_id', 'Todas las empresas', (empresas.datos ?? []).map((e) => [e.id, e.nombre]))}
        {texto('usuario_id', 'Id de usuario')}
        {texto('registro_id', 'Id de registro')}
        <button onClick={() => setParams({ tab: 'auditoria' })} className="text-xs text-zinc-500 hover:text-zinc-300">Limpiar</button>
        <button onClick={() => setExportando(true)} className={`${BOTON} ml-auto`}><Download size={13} />Exportar</button>
      </div>

      {lista.cargando ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : (
        <>
          {lista.items.length > 0 && <TablaAuditoria items={lista.items} onVer={setAbierto} />}
          {lista.error
            ? <ErrorCarga error={lista.error} onReintentar={lista.items.length > 0 ? lista.cargarMas : lista.recargar} />
            : lista.items.length === 0 && (
              <p className="rounded-lg border border-zinc-800 py-12 text-center text-xs text-zinc-500">No hay cambios con estos filtros.</p>
            )}
          {lista.hayMas && !lista.error && (
            <button onClick={lista.cargarMas} disabled={lista.cargandoMas} className={BOTON}>
              {lista.cargandoMas ? 'Cargando…' : 'Cargar más'}
            </button>
          )}
        </>
      )}

      {abierto && <PanelDetalle item={abierto} onVer={setAbierto} onClose={() => setAbierto(null)} />}
      {exportando && <ExportarModal filtros={filtros} onClose={() => setExportando(false)} />}
    </div>
  )
}
