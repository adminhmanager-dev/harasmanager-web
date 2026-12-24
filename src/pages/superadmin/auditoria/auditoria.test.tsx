// WEB-062
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = await vi.hoisted(async () => (await import('../../../test/mockServicios')).crearMocks())
const archivo = vi.hoisted(() => vi.fn())
vi.mock('../../../lib/api', () => ({ ...h.modApi, api: { ...h.modApi.api, archivo } }))
vi.mock('../../../lib/supabase', () => h.modSupabase)

import { auditoriaService, leerCodigoSoporte, pideMotivo, type AuditoriaItem, type CambioCampo } from '../../../services/auditoriaService'
import { TrazaVista } from '../TrazaPage'
import DiffCampos from './DiffCampos'
import { leerFiltros, quien } from './modelo'
import PanelDetalle, { PedirMotivo } from './PanelDetalle'
import TablaAuditoria from './TablaAuditoria'

const ID = '0123456789abcdef0123456789abcdef'
const item = (d: Partial<AuditoriaItem> = {}): AuditoriaItem => ({
  id: 'a1', created_at: '2026-12-20T12:00:00Z', tabla: 'caballo', registro_id: 'c1', operacion: 'UPDATE', campos: ['nombre'],
  usuario_id: 'u1', usuario_email: 'ana@x.com', sociedad_id: 's', origen: 'api', job: null, sin_rls: null, request_id: ID, ...d,
})
const cambio = (campo: string, antes: unknown, despues: unknown): CambioCampo => ({ campo, antes, despues, cambio: antes !== despues })
const html = (nodo: React.ReactNode) => renderToStaticMarkup(<MemoryRouter>{nodo}</MemoryRouter>)

beforeEach(() => { h.reiniciar(); archivo.mockReset() })

describe('diff campo a campo', () => {
  it('alta: solo el después', () => {
    const r = html(<DiffCampos operacion="INSERT" cambios={[cambio('nombre', null, 'Luna'), cambio('activo', null, true)]} />)
    expect(r).toContain('Después')
    expect(r).not.toContain('Antes')
    expect(r).toContain('Luna')
    expect(r).toContain('sí')
  })
  it('baja: solo el antes', () => {
    const r = html(<DiffCampos operacion="DELETE" cambios={[cambio('nombre', 'Luna', null)]} />)
    expect(r).toContain('Antes')
    expect(r).not.toContain('Después')
    expect(r).toContain('Luna')
  })
  it('cambio: antes y después; lo que no cambió va plegado', () => {
    const r = html(<DiffCampos operacion="UPDATE" cambios={[cambio('nombre', 'Luna', 'Sol'), cambio('categoria', 'Yegua', 'Yegua')]} />)
    const [arriba, plegado] = r.split('<details')
    expect(arriba).toContain('Luna')
    expect(arriba).toContain('Sol')
    expect(arriba).not.toContain('Yegua')
    expect(plegado).toContain('1 campos sin cambios')
    expect(plegado).toContain('Yegua')
  })
  it('clínico: dice que cambió y nunca muestra la huella', () => {
    const r = html(<DiffCampos operacion="UPDATE" cambios={[cambio('diagnostico', 'sha256:aaaa', 'sha256:bbbb')]} />)
    expect(r).toContain('Cambió')
    expect(r).not.toContain('sha256')
    expect(html(<DiffCampos operacion="INSERT" cambios={[cambio('diagnostico', null, 'sha256:bbbb')]} />)).toContain('contenido protegido')
  })
})

describe('motivo', () => {
  it('sin motivo válido no sale ningún pedido', async () => {
    for (const motivo of ['', '   ', 'corto    ']) {
      await expect(auditoriaService.detalle(item(), motivo)).rejects.toThrow('motivo')
      await expect(auditoriaService.exportar({ tabla: 'caballo' }, { incluirDatos: true, motivo })).rejects.toThrow('motivo')
    }
    await expect(auditoriaService.exportar({}, { incluirDatos: true })).rejects.toThrow('motivo')
    h.sinApi()
    expect(archivo).not.toHaveBeenCalled()
  })
  it('con motivo, o en una tabla que no lo pide, sí', async () => {
    await auditoriaService.detalle(item(), ' reclamo del cliente ')
    await auditoriaService.detalle(item({ tabla: 'torneo' }))
    expect(h.get.mock.calls.map((c) => c[0])).toEqual([
      '/superadmin/auditoria/a1?motivo=reclamo+del+cliente', '/superadmin/auditoria/a1',
    ])
    expect(pideMotivo('historial_clinico')).toBe(true)
    expect(pideMotivo(null)).toBe(true)
  })
  it('el panel lo pide antes de mostrar nada', () => {
    const panel = (i: AuditoriaItem) => html(<PanelDetalle item={i} onVer={() => {}} onClose={() => {}} />)
    expect(panel(item())).toContain('¿Por qué lo necesitás ver?')
    expect(panel(item({ tabla: 'torneo' }))).not.toContain('¿Por qué')
    expect(html(<PedirMotivo onConfirmar={() => {}} />)).toMatch(/<button[^>]*disabled/)
  })
})

describe('listado y export', () => {
  it('filtros y cursor viajan en la query; nunca pide datos', async () => {
    h.get.mockResolvedValue({ items: [], siguiente: null })
    await auditoriaService.listar({ tabla: 'caballo', usuario_id: 'u', desde: '2026-12-01' }, 'cur')
    expect(h.get).toHaveBeenCalledWith('/superadmin/auditoria?tabla=caballo&usuario_id=u&desde=2026-12-01&cursor=cur')
    await auditoriaService.lineaDeTiempo('caballo', 'a/b')
    expect(h.get).toHaveBeenLastCalledWith('/superadmin/auditoria/registro/caballo/a%2Fb')
    for (const [ruta] of h.get.mock.calls) expect(ruta).not.toMatch(/datos/)
  })
  it('export sin datos no manda motivo; con datos, sí', async () => {
    await auditoriaService.exportar({ tabla: 'caballo' }, { incluirDatos: false, motivo: 'no hace falta' })
    await auditoriaService.exportar({ tabla: 'caballo' }, { incluirDatos: true, motivo: 'pedido legal 12' })
    expect(archivo.mock.calls.map((c) => c[0])).toEqual([
      '/superadmin/auditoria/export?tabla=caballo',
      '/superadmin/auditoria/export?tabla=caballo&incluir_datos=true&motivo=pedido+legal+12',
    ])
  })
  it('filtros desde la URL: últimos 7 días si nada más acota', () => {
    const leer = (q: string) => leerFiltros(new URLSearchParams(q), '2026-12-24')
    expect(leer('tab=auditoria')).toEqual({ desde: '2026-12-18', hasta: '2026-12-24' })
    expect(leer('usuario_id=u')).toEqual({ usuario_id: 'u', desde: '2026-12-18', hasta: '2026-12-24' })
    expect(leer('tabla=caballo&registro_id=c')).toEqual({ tabla: 'caballo', registro_id: 'c' })
  })
  it('tabla: quién, qué y link a la traza', () => {
    const r = html(<TablaAuditoria items={[item()]} onVer={() => {}} />)
    expect(r).toContain('ana@x.com')
    expect(r).toContain('Cambio')
    expect(r).toContain(`/superadmin/trazas/${ID}`)
    expect(quien({ usuario_email: null, usuario_id: null, job: 'sellar', origen: 'job' })).toBe('job sellar')
  })
})

describe('traza', () => {
  it('acepta el código completo como venga pegado y rechaza el corto', () => {
    expect(leerCodigoSoporte(` ${ID.toUpperCase()} `)).toBe(ID)
    expect(leerCodigoSoporte('01234567-89ab-cdef-0123-456789abcdef')).toBe(ID)
    expect(leerCodigoSoporte('01234567')).toBeNull()
  })
  it('muestra cambios, eventos y jobs', () => {
    const r = html(<TrazaVista traza={{
      request_id: ID, auditoria: [item()], truncado: true, eventos: [],
      jobs: [{ id: 'j', job: 'sellar_auditoria', inicio: '2026-12-20T12:00:00Z', fin: '2026-12-20T12:00:01Z', estado: 'error', filas_afectadas: 0, resultado: {}, error_clase: 'DBError', error_sqlstate: '57014' }],
    }} />)
    expect(r).toContain('Hay más cambios')
    expect(r).toContain('No dejó eventos')
    expect(r).toContain('sellar_auditoria')
    expect(r).toContain('57014')
  })
})
