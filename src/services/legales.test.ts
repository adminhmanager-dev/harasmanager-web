// WEB-028: notificacionService, leadsService y terminosService por los dos caminos.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  // Cadena de PostgREST: cada método devuelve la misma cadena; el `await` resuelve `resultado`.
  const cadena: Record<string, unknown> & { resultado: { data: unknown; error: unknown } } = {
    resultado: { data: null, error: null },
  }
  for (const m of ['select', 'order', 'limit', 'eq', 'insert', 'update', 'single', 'maybeSingle']) {
    cadena[m] = vi.fn(() => cadena)
  }
  cadena.then = (ok: (v: unknown) => unknown, ko: (e: unknown) => unknown) =>
    Promise.resolve(cadena.resultado).then(ok, ko)
  return {
    usaApi: vi.fn<(dominio: string) => boolean>(),
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    from: vi.fn(() => cadena),
    cadena,
  }
})

vi.mock('../lib/api', () => ({ usaApi: h.usaApi, api: { get: h.get, post: h.post, patch: h.patch } }))
vi.mock('../lib/supabase', () => ({ getSupabaseClient: () => ({ from: h.from }) }))

import { actualizarLead, crearLeadManual, insertarLead, listarLeads } from './leadsService'
import { notificacionService } from './notificacionService'
import { aceptarTerminos, getTerminosVigentes, usuarioAceptoTerminos } from './terminosService'

const lead = {
  nombre: 'Ana',
  email: 'ana@demo.local',
  telefono: '',
  nombre_establecimiento: 'La Ana',
  cantidad_animales: '10-50',
  modulos_interes: ['cria'],
  mensaje: '',
}

beforeEach(() => {
  vi.clearAllMocks()
  h.cadena.resultado = { data: null, error: null }
})

describe('notificacionService (dominio alertas)', () => {
  it('flag prendido: /me/notificaciones', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue([{ id: 'n1' }])
    h.post.mockResolvedValue(undefined)

    expect(await notificacionService.listar()).toEqual([{ id: 'n1' }])
    await notificacionService.marcarLeida('n1')
    await notificacionService.marcarTodasLeidas()

    expect(h.usaApi).toHaveBeenCalledWith('alertas')
    expect(h.get).toHaveBeenCalledWith('/me/notificaciones')
    expect(h.post).toHaveBeenCalledWith('/me/notificaciones/n1/leida')
    expect(h.post).toHaveBeenCalledWith('/me/notificaciones/leidas')
    expect(h.from).not.toHaveBeenCalled()
  })

  it('flag apagado: tabla notificacion por Supabase', async () => {
    h.usaApi.mockReturnValue(false)
    h.cadena.resultado = { data: [{ id: 'n1' }], error: null }

    expect(await notificacionService.listar()).toEqual([{ id: 'n1' }])
    await notificacionService.marcarLeida('n1')
    expect(h.from).toHaveBeenCalledWith('notificacion')
    expect(h.cadena.limit).toHaveBeenCalledWith(20)
    expect(h.cadena.update).toHaveBeenCalledWith({ leida: true })
    expect(h.get).not.toHaveBeenCalled()
    expect(h.post).not.toHaveBeenCalled()
  })
})

describe('leadsService (dominio legales)', () => {
  it('flag prendido: la landing hace POST /leads sin origen ni estado', async () => {
    h.usaApi.mockReturnValue(true)
    await insertarLead(lead)
    expect(h.post).toHaveBeenCalledWith('/leads', lead)
    expect(h.from).not.toHaveBeenCalled()
  })

  it('flag apagado: insert anónimo con origen landing y estado nuevo', async () => {
    h.usaApi.mockReturnValue(false)
    await insertarLead(lead)
    expect(h.from).toHaveBeenCalledWith('lead')
    expect(h.cadena.insert).toHaveBeenCalledWith([{ ...lead, origen: 'landing', estado: 'nuevo' }])
    expect(h.post).not.toHaveBeenCalled()
  })

  it('flag prendido: panel del superadmin por /superadmin/leads', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue([{ id: 'l1' }])
    const manual = { ...lead, estado: 'nuevo' as const, responsable: 'Facu', notas: '' }

    expect(await listarLeads()).toEqual([{ id: 'l1' }])
    await crearLeadManual(manual)
    await actualizarLead('l1', { estado: 'contactado' })

    expect(h.get).toHaveBeenCalledWith('/superadmin/leads')
    expect(h.post).toHaveBeenCalledWith('/superadmin/leads', manual)
    expect(h.patch).toHaveBeenCalledWith('/superadmin/leads/l1', { estado: 'contactado' })
    expect(h.from).not.toHaveBeenCalled()
  })

  it('flag apagado: listarLeads ordena por created_at desc', async () => {
    h.usaApi.mockReturnValue(false)
    h.cadena.resultado = { data: [{ id: 'l1' }], error: null }
    expect(await listarLeads()).toEqual([{ id: 'l1' }])
    expect(h.cadena.order).toHaveBeenCalledWith('created_at', { ascending: false })
  })

  it('el error de la API sube (por ejemplo el 429 del rate limit)', async () => {
    h.usaApi.mockReturnValue(true)
    const err = Object.assign(new Error('Demasiadas solicitudes'), { status: 429, code: 'rate_limited' })
    h.post.mockRejectedValueOnce(err)
    await expect(insertarLead(lead)).rejects.toBe(err)
  })
})

describe('terminosService (dominio legales)', () => {
  const vigentes = { id: 't2', version: 2, titulo: 'T', contenido: 'C', aceptado: false }

  it('flag prendido: vigentes sin el campo aceptado, y aceptado por versión', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValue(vigentes)

    expect(await getTerminosVigentes()).toEqual({ id: 't2', version: 2, titulo: 'T', contenido: 'C' })
    expect(await usuarioAceptoTerminos('u1', 't2')).toBe(false)
    h.get.mockResolvedValue({ ...vigentes, aceptado: true })
    expect(await usuarioAceptoTerminos('u1', 't2')).toBe(true)
    expect(await usuarioAceptoTerminos('u1', 'otra-version')).toBe(false)
    expect(h.get).toHaveBeenCalledWith('/terminos/vigentes')
    expect(h.from).not.toHaveBeenCalled()
  })

  it('flag prendido: sin términos o con error → null, como el camino Supabase', async () => {
    h.usaApi.mockReturnValue(true)
    h.get.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('caída'))
    expect(await getTerminosVigentes()).toBeNull()
    expect(await getTerminosVigentes()).toBeNull()
  })

  it('flag prendido: aceptar es POST /terminos/{id}/aceptar', async () => {
    h.usaApi.mockReturnValue(true)
    await aceptarTerminos('u1', 't2')
    expect(h.post).toHaveBeenCalledWith('/terminos/t2/aceptar')
  })

  it('flag apagado: tablas terminos_condiciones y terminos_aceptacion', async () => {
    h.usaApi.mockReturnValue(false)
    h.cadena.resultado = { data: { id: 't2', version: 2, titulo: 'T', contenido: 'C' }, error: null }
    expect(await getTerminosVigentes()).toEqual({ id: 't2', version: 2, titulo: 'T', contenido: 'C' })
    expect(await usuarioAceptoTerminos('u1', 't2')).toBe(true)
    await aceptarTerminos('u1', 't2')
    expect(h.from).toHaveBeenCalledWith('terminos_condiciones')
    expect(h.from).toHaveBeenCalledWith('terminos_aceptacion')
    expect(h.cadena.insert).toHaveBeenCalledWith({ usuario_id: 'u1', version_id: 't2' })
    expect(h.get).not.toHaveBeenCalled()
  })
})
