// WEB-027: adminService, moduloService, superAdminService, perfilService y transferEmpresaService
// por los dos caminos (flags `admin`, `superadmin`, `sociedades`).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = await vi.hoisted(async () => (await import('../test/mockServicios')).crearMocks())
const store = vi.hoisted(() => ({ rol: 'admin' as string | null, sociedadActiva: { id: 's' } as { id: string } | null }))
vi.mock('../lib/api', () => h.modApi)
vi.mock('../lib/supabase', () => h.modSupabase)
vi.mock('../store/authStore', () => ({ useAuthStore: { getState: () => store } }))

import * as admin from './adminService'
import * as modulos from './moduloService'
import { perfilService } from './perfilService'
import { superAdminService } from './superAdminService'
import { transferEmpresaService } from './transferEmpresaService'

const alta = { nombre: ' Ana ', apellido: 'Paz', email: ' a@x.com ', password: '', rol: 'piloto', modulos: { centro_cria: true } }

beforeEach(() => {
  h.reiniciar()
  store.rol = 'admin'
  store.sociedadActiva = { id: 's' }
})

describe('flags prendidos', () => {
  beforeEach(() => h.prender('admin', 'superadmin', 'sociedades'))

  it('miembros y accesos por caballo', async () => {
    h.get.mockResolvedValueOnce([{ membresia_id: 'm', id: 'u', rol: 'piloto', telefono: null, activo: true }])
    expect(await admin.getUsuarios('s')).toEqual([{ id: 'u', rol: 'piloto', telefono: undefined, activo: true }])
    h.get.mockResolvedValueOnce([{ id: 'a', vet_id: 'v', caballo_id: 'c', activo: true, vet: null, caballo: { nombre: 'X' } }])
    expect((await admin.getAccesosVet('s'))[0]).toMatchObject({ vet: { nombre: 'Veterinario' }, caballo: { nombre: 'X' } })

    await admin.otorgarAccesosBulk('v', ['c1', 'c2'], 'yo')
    expect(h.post).toHaveBeenLastCalledWith('/sociedades/s/accesos-vet', { vet_id: 'v', caballo_ids: ['c1', 'c2'] })
    await admin.otorgarAcceso({ vet_id: 'v', caballo_id: 'c' }, 'yo')
    expect(h.post).toHaveBeenLastCalledWith('/sociedades/s/accesos-vet', { vet_id: 'v', caballo_ids: ['c'] })
    await admin.revocarAcceso('a')
    expect(h.post).toHaveBeenLastCalledWith('/sociedades/s/accesos-vet/revocar', { ids: ['a'] })
    h.sinSupabase()
  })

  it('veterinarios, destinos y transferencia del vet (WEB-064)', async () => {
    h.get.mockResolvedValueOnce([{ id: 'v', nombre: 'V', apellido: 'W', email: 'v@x' }])
    expect(await admin.getVeterinariosPlataforma()).toHaveLength(1)
    h.get.mockResolvedValueOnce([{ id: 'z', nombre: 'Z' }])
    expect(await transferEmpresaService.listarTodasSociedades()).toEqual([{ id: 'z', nombre: 'Z' }])
    expect(h.get.mock.calls.map((c) => c[0])).toEqual(['/sociedades/s/veterinarios', '/vet/sociedades'])
    await transferEmpresaService.transferirVet(['c'], 'z')
    expect(h.post).toHaveBeenCalledWith('/vet/caballos/transferir', { caballo_ids: ['c'], sociedad_destino_id: 'z' })
    h.sinSupabase()
  })

  it('acceso total a la sociedad', async () => {
    h.get.mockResolvedValueOnce([{ id: 'a', vet: { nombre: 'V' } }])
    expect((await admin.getAccesosTotales('s'))[0].vet.nombre).toBe('V')
    await admin.otorgarAccesoTotal('v', 's', 'yo')
    expect(h.post).toHaveBeenCalledWith('/sociedades/s/accesos-vet-sociedad', { vet_id: 'v' })
    await admin.revocarAccesoTotal('a')
    expect(h.del).toHaveBeenCalledWith('/sociedades/s/accesos-vet-sociedad/a')
  })

  it('sin sociedad activa no manda nada', async () => {
    store.sociedadActiva = null
    await expect(admin.revocarAccesosBulk(['a'])).rejects.toThrow('sociedad activa')
    await expect(transferEmpresaService.transferir({ caballoIds: ['c'], tipo: 'no_registrada' })).rejects.toThrow('sociedad activa')
    h.sinApi()
  })

  it('mis módulos y catálogo', async () => {
    h.get.mockResolvedValueOnce([{ modulo_codigo: 'centro_cria', org_habilitado: true, usuario_habilitado: false }])
    expect(await modulos.getMisAccesos()).toEqual({ centro_cria: { org: true, usuario: false } })
    h.get.mockResolvedValueOnce([])
    await modulos.listarModulos()
    expect(h.get.mock.calls.map((c) => c[0])).toEqual(['/me/modulos', '/catalogos/modulos'])
  })

  it('prender módulos: cada rol por su ruta', async () => {
    store.rol = 'superadmin'
    await modulos.toggleSociedadModulo('s', 'centro_cria', true)
    await modulos.toggleMembresiaModulo('m', 'centro_cria', false)
    await modulos.toggleUsuarioModulo('u', 'centro_cria', true)
    expect(h.put.mock.calls).toEqual([
      ['/superadmin/sociedades/s/modulos/centro_cria', { habilitado: true }],
      ['/superadmin/membresias/m/modulos/centro_cria', { habilitado: false }],
      ['/superadmin/usuarios/u/modulos/centro_cria', { habilitado: true }],
    ])

    store.rol = 'admin'
    await modulos.toggleMembresiaModulo('m', 'centro_cria', true)
    expect(h.put).toHaveBeenLastCalledWith('/sociedades/s/membresias/m/modulos/centro_cria', { habilitado: true })
    h.sinSupabase()

    // El superadmin no tiene sociedad activa: sin su flag no puede ir por la ruta del admin.
    h.prender('admin')
    store.rol = 'superadmin'
    await modulos.toggleMembresiaModulo('m', 'centro_cria', true)
    expect(h.rpc).toHaveBeenCalledWith('set_membresia_modulo', expect.objectContaining({ p_membresia_id: 'm' }))
  })

  it('accesos a un módulo por miembro', async () => {
    h.get.mockResolvedValueOnce([
      { membresia_id: 'm', usuario_id: 'u', nombre: 'Ana', apellido: 'Paz', email: 'a@x.com', rol: 'piloto', habilitado: true },
    ])
    expect(await modulos.listarAccesoMembresiasPorModulo('s', 'polo')).toEqual([
      { id: 'u', membresiaId: 'm', nombre: 'Ana', apellido: 'Paz', email: 'a@x.com', rol: 'piloto', tieneAcceso: true },
    ])
    expect(h.get).toHaveBeenCalledWith('/sociedades/s/modulos/polo/accesos')
    h.sinSupabase()
  })

  it('membresía del vet a mano', async () => {
    await superAdminService.activarSuscripcionVeterinario('u')
    expect(h.put).toHaveBeenCalledWith('/superadmin/veterinarios/u/suscripcion')
    await superAdminService.desactivarSuscripcionVeterinario('u')
    expect(h.del).toHaveBeenCalledWith('/superadmin/veterinarios/u/suscripcion')
    h.sinSupabase()
  })

  it('alta de usuario: invita por mail, sin contraseña, y después prende los módulos', async () => {
    store.rol = 'superadmin'
    h.post.mockResolvedValue({ membresia_id: 'm9' })
    expect(superAdminService.altaPorInvitacion()).toBe(true)
    await superAdminService.crearUsuario('s', { ...alta, password: 'no-viaja' })
    expect(h.post).toHaveBeenCalledExactlyOnceWith('/sociedades/s/usuarios', {
      email: 'a@x.com', rol: 'piloto', nombre: 'Ana', apellido: 'Paz',
    })
    expect(h.put).toHaveBeenCalledExactlyOnceWith('/superadmin/membresias/m9/modulos/centro_cria', { habilitado: true })
    h.sinSupabase()
  })

  it('eliminar usuario: el motivo de la API llega tal cual', async () => {
    await superAdminService.eliminarVeterinarioDefinitivo('u')
    expect(h.del).toHaveBeenCalledWith('/superadmin/usuarios/u')
    h.del.mockRejectedValueOnce(new Error('No se puede eliminar: dejó datos'))
    await expect(superAdminService.eliminarVeterinarioDefinitivo('u')).rejects.toThrow('dejó datos')
    h.sinSupabase()
  })

  it('panel: empresas, membresías, veterinarios y actividad', async () => {
    const empresa = { id: 's', nombre: 'H', cantidad_caballos: 3, cantidad_usuarios: 2, cantidad_campos: 1, modulos: {} }
    h.get.mockResolvedValueOnce([empresa]).mockResolvedValueOnce([empresa])
    expect(await superAdminService.listarEmpresas()).toEqual([
      { id: 's', nombre: 'H', cantidadCaballos: 3, cantidadUsuarios: 2, cantidadCampos: 1, modulos: {} },
    ])
    expect(await superAdminService.getTodasEmpresas()).toEqual([{ id: 's', nombre: 'H' }])
    h.post.mockResolvedValueOnce(empresa)
    await superAdminService.crearEmpresa(' H ')
    expect(h.post).toHaveBeenCalledWith('/superadmin/sociedades', { nombre: 'H' })

    h.get.mockResolvedValueOnce([{ id: 'm', usuario_id: 'u', activa: false, modulos: {} }])
    expect((await superAdminService.listarUsuariosPorEmpresa('s'))[0]).toEqual({ id: 'm', usuario_id: 'u', activo: false, modulos: {} })
    h.get.mockResolvedValueOnce([{ id: 'v', caballos_propios: 4, suscripcion_estado: 'activa', modulos: {} }])
    expect((await superAdminService.listarVeterinarios())[0]).toMatchObject({ caballosPropios: 4, suscripcionEstado: 'activa' })
    h.get.mockResolvedValueOnce([{ usuario_id: 'u' }])
    expect((await superAdminService.listarActividad())[0].ultima_accion).toBeNull()

    await superAdminService.cambiarRol('m', 'admin')
    await superAdminService.toggleActivo('m', false)
    expect(h.patch.mock.calls).toEqual([
      ['/superadmin/membresias/m', { rol: 'admin' }], ['/superadmin/membresias/m', { activa: false }],
    ])
    await superAdminService.eliminarUsuario('m')
    await superAdminService.eliminarEmpresa('s')
    expect(h.del.mock.calls.map((c) => c[0])).toEqual(['/superadmin/membresias/m', '/superadmin/sociedades/s'])
    h.sinSupabase()
  })

  it('perfil y transferencia entre empresas', async () => {
    h.get.mockResolvedValueOnce({ id: 'u' })
    await perfilService.obtenerMio('u')
    expect(h.get).toHaveBeenCalledWith('/me/perfil')
    h.get.mockResolvedValueOnce([{ id: 's', nombre: 'A' }, { id: 'z', nombre: 'B' }])
    expect(await transferEmpresaService.listarSociedades('s')).toEqual([{ id: 'z', nombre: 'B' }])
    await transferEmpresaService.transferir({ caballoIds: ['c'], tipo: 'registrada', sociedadDestinoId: 'z' })
    await transferEmpresaService.transferir({ caballoIds: ['c'], tipo: 'no_registrada', entidadNombre: 'X' })
    expect(h.post.mock.calls).toEqual([
      ['/sociedades/s/caballos/transferir', { caballo_ids: ['c'], tipo: 'registrada', sociedad_destino_id: 'z' }],
      ['/sociedades/s/caballos/transferir', { caballo_ids: ['c'], tipo: 'no_registrada', sociedad_destino_id: null }],
    ])
    h.sinSupabase()
  })
})

describe('flags apagados: todo por Supabase', () => {
  beforeEach(() => h.prender())

  it('tablas, RPC y Edge Functions de siempre', async () => {
    await admin.getUsuarios('s')
    await admin.getAccesosVet('s')
    await admin.otorgarAccesosBulk('v', ['c'], 'yo')
    await admin.revocarAccesosBulk(['a'])
    await admin.getAccesosTotales('s')
    await admin.otorgarAccesoTotal('v', 's', 'yo')
    await admin.revocarAccesoTotal('a')
    await modulos.getMisAccesos()
    await modulos.listarModulos()
    await superAdminService.listarEmpresas()
    await superAdminService.listarUsuariosPorEmpresa('s')
    await superAdminService.listarActividad()
    await superAdminService.eliminarEmpresa('s')
    await perfilService.obtenerMio('u')
    await transferEmpresaService.listarSociedades('s')
    await transferEmpresaService.transferir({ caballoIds: ['c'], tipo: 'no_registrada' })
    h.invoke.mockResolvedValue({ data: {}, error: null })
    expect(superAdminService.altaPorInvitacion()).toBe(false)
    await superAdminService.crearUsuario('s', { ...alta, password: 'x' })
    await superAdminService.eliminarVeterinarioDefinitivo('u')
    expect(h.invoke.mock.calls.map((c) => c[0])).toEqual(['create-user', 'eliminar-usuario'])
    expect(new Set(h.rpc.mock.calls.map((c) => c[0]))).toEqual(new Set(['get_mis_accesos_modulo', 'superadmin_actividad_usuarios']))
    h.sinApi()
  })
})
