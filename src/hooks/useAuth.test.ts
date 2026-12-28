// WEB-030: la carga del perfil deja el store igual por los dos caminos.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = await vi.hoisted(async () => (await import('../test/mockServicios')).crearMocks())
vi.mock('../lib/api', () => h.modApi)
vi.mock('../lib/supabase', () => h.modSupabase)

import { getSupabaseClient } from '../lib/supabase'
import { useAuthStore } from '../store/authStore'
import { cargarPerfilProd } from './useAuth'

const sociedad = { id: 's1', nombre: 'Haras Uno', activa: true }
const modulosApi = [{ modulo_codigo: 'centro_cria', org_habilitado: true, usuario_habilitado: true }]
const modulos = { centro_cria: { org: true, usuario: true } }

/** Prepara el mismo usuario por los dos caminos. */
function preparar(camino: 'api' | 'supabase', rol: string | null, conMembresia = false) {
  h.prender(...(camino === 'api' ? ['sociedades'] : []))
  h.get.mockImplementation(async (ruta: string) =>
    ruta === '/me/modulos' ? modulosApi : {
      id: 'u', rol,
      membresias: conMembresia
        ? [
            { sociedad_id: 's1', sociedad_nombre: 'Haras Uno', sociedad_activa: true, rol: 'piloto' },
            { sociedad_id: 's2', sociedad_nombre: 'Otro', sociedad_activa: true, rol: 'admin' },
          ]
        : [],
    })
  h.rpc.mockImplementation(async () => ({ data: modulosApi, error: null }))
  h.from.mockImplementation((tabla: string) => {
    h.cadena.resultado = tabla === 'usuario'
      ? { data: { rol }, error: null }
      : { data: conMembresia ? [{ cat_rol: { nombre: 'piloto' }, sociedad }, { cat_rol: { nombre: 'admin' }, sociedad: { id: 's2' } }] : [], error: null }
    return h.cadena
  })
}

const cargar = () => cargarPerfilProd('u', getSupabaseClient())

beforeEach(() => {
  h.reiniciar()
  useAuthStore.getState().clear()
  useAuthStore.getState().setLoading(true)
})

describe.each(['api', 'supabase'] as const)('por %s', (camino) => {
  it('miembro: la sociedad más antigua, su rol y los módulos', async () => {
    preparar(camino, null, true)
    await cargar()
    expect(useAuthStore.getState()).toMatchObject({ rol: 'piloto', sociedadActiva: sociedad, modulos, loading: false })
  })

  it('veterinario: rol global y módulos, sin sociedad', async () => {
    preparar(camino, 'veterinario')
    await cargar()
    expect(useAuthStore.getState()).toMatchObject({ rol: 'veterinario', sociedadActiva: null, modulos, loading: false })
  })

  it('superadmin', async () => {
    preparar(camino, 'superadmin')
    await cargar()
    expect(useAuthStore.getState()).toMatchObject({ rol: 'superadmin', sociedadActiva: null, loading: false })
  })

  it('sin membresía: queda sin sociedad ni rol, pero deja de cargar', async () => {
    preparar(camino, null)
    await cargar()
    expect(useAuthStore.getState()).toMatchObject({ rol: null, sociedadActiva: null, loading: false })
  })

  it('si ya hay rol no vuelve a pedir', async () => {
    preparar(camino, null)
    useAuthStore.setState({ rol: 'admin' })
    await cargar()
    h.sinApi()
    h.sinSupabase()
  })
})

describe('por la API', () => {
  it('pide /me y /me/modulos a la vez y nada a Supabase', async () => {
    preparar('api', null, true)
    await cargar()
    expect(h.get.mock.calls.map((c) => c[0])).toEqual(['/me', '/me/modulos'])
    h.sinSupabase()
  })

  it('si fallan los módulos, entra igual sin módulos', async () => {
    preparar('api', 'veterinario')
    const ok = h.get.getMockImplementation()!
    h.get.mockImplementation(async (r: string) => { if (r === '/me/modulos') throw new Error('x'); return ok(r) })
    await cargar()
    expect(useAuthStore.getState()).toMatchObject({ rol: 'veterinario', modulos: {} })
  })

  it('si falla /me, conserva la sesión y guarda el error para poder reintentar', async () => {
    preparar('api', null, true)
    const ok = h.get.getMockImplementation()!
    const caida = new Error('caída')
    h.get.mockRejectedValue(caida)
    useAuthStore.setState({ session: {} as never })
    await cargar()
    expect(useAuthStore.getState()).toMatchObject({ session: {}, rol: null, perfilCargado: false, errorPerfil: caida })

    useAuthStore.getState().setErrorPerfil(null)
    h.get.mockImplementation(ok)
    await cargar()
    expect(useAuthStore.getState()).toMatchObject({ rol: 'piloto', perfilCargado: true, errorPerfil: null })
  })

  it('si la sesión venció (401), limpia el store', async () => {
    preparar('api', null, true)
    h.get.mockRejectedValue(Object.assign(new Error('vencido'), { status: 401 }))
    useAuthStore.setState({ session: {} as never })
    await cargar()
    expect(useAuthStore.getState()).toMatchObject({ session: null, perfilCargado: false, errorPerfil: null })
  })

  it('si se cerró la sesión mientras cargaba, no deja un error colgado', async () => {
    preparar('api', null, true)
    h.get.mockRejectedValue(new Error('caída'))
    await cargar()
    expect(useAuthStore.getState()).toMatchObject({ session: null, errorPerfil: null })
  })
})
