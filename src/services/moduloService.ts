import { api, usaApi } from '../lib/api'
import { getSupabaseClient } from '../lib/supabase'
import { useAuthStore } from '../store/authStore'
import type { Api, ApiBody } from '../types/api'
import type { ModuloCodigo, AccesoModulo, Modulo } from '../types/modulo'

/**
 * WEB-027. El superadmin prende módulos de empresas, miembros y usuarios (flag `superadmin`); el
 * admin de una sociedad, solo los de su gente (`PermisosCentroTab`, flag `admin`).
 */
const porApi = () => usaApi('superadmin') && useAuthStore.getState().rol === 'superadmin'

async function setModulo(recurso: string, codigo: ModuloCodigo, habilitado: boolean): Promise<void> {
  const body: ApiBody<'PUT', '/superadmin/sociedades/{sociedad_id}/modulos/{codigo}'> = { habilitado }
  await api.put(`${recurso}/modulos/${codigo}`, body)
}

type FilaAcceso = { modulo_codigo: string; org_habilitado: boolean; usuario_habilitado: boolean }

function aAccesos(filas: FilaAcceso[]): Partial<Record<ModuloCodigo, AccesoModulo>> {
  const result: Partial<Record<ModuloCodigo, AccesoModulo>> = {}
  for (const row of filas) {
    result[row.modulo_codigo as ModuloCodigo] = { org: row.org_habilitado, usuario: row.usuario_habilitado }
  }
  return result
}

export interface UserAccesoModulo {
  id: string          // usuario_id
  membresiaId: string
  nombre: string
  apellido: string
  email: string
  rol: string
  tieneAcceso: boolean
}

export async function listarModulos(): Promise<Modulo[]> {
  if (usaApi('sociedades')) {
    return (await api.get<Api<'GET', '/catalogos/modulos'>>('/catalogos/modulos')) as Modulo[]
  }
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('cat_modulo')
    .select('id, codigo, nombre, activo')
    .eq('activo', true)
    .order('nombre')
  if (error) throw error
  return (data ?? []) as Modulo[]
}

export async function getMisAccesos(): Promise<Partial<Record<ModuloCodigo, AccesoModulo>>> {
  if (usaApi('sociedades')) return aAccesos(await api.get<Api<'GET', '/me/modulos'>>('/me/modulos'))
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('get_mis_accesos_modulo')
  if (error) throw error
  return aAccesos((data ?? []) as FilaAcceso[])
}

export async function toggleSociedadModulo(sociedadId: string, moduloCodigo: ModuloCodigo, valor: boolean): Promise<void> {
  if (porApi()) return setModulo(`/superadmin/sociedades/${sociedadId}`, moduloCodigo, valor)
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('set_sociedad_modulo', {
    p_sociedad_id: sociedadId,
    p_modulo_codigo: moduloCodigo,
    p_habilitado: valor,
  })
  if (error) throw error
}

export async function toggleMembresiaModulo(membresiaId: string, moduloCodigo: ModuloCodigo, valor: boolean): Promise<void> {
  if (porApi()) return setModulo(`/superadmin/membresias/${membresiaId}`, moduloCodigo, valor)
  const { rol, sociedadActiva } = useAuthStore.getState()
  if (usaApi('admin') && rol !== 'superadmin') {
    if (!sociedadActiva) throw new Error('No hay una sociedad activa.')
    return setModulo(`/sociedades/${sociedadActiva.id}/membresias/${membresiaId}`, moduloCodigo, valor)
  }
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('set_membresia_modulo', {
    p_membresia_id: membresiaId,
    p_modulo_codigo: moduloCodigo,
    p_habilitado: valor,
  })
  if (error) throw error
}

export async function toggleUsuarioModulo(usuarioId: string, moduloCodigo: ModuloCodigo, valor: boolean): Promise<void> {
  if (porApi()) return setModulo(`/superadmin/usuarios/${usuarioId}`, moduloCodigo, valor)
  const supabase = getSupabaseClient()
  const { error } = await supabase.rpc('set_usuario_modulo', {
    p_usuario_id: usuarioId,
    p_modulo_codigo: moduloCodigo,
    p_habilitado: valor,
  })
  if (error) throw error
}

/** Acceso por usuario a un módulo, para todos los miembros activos de una sociedad. */
export async function listarAccesoMembresiasPorModulo(sociedadId: string, moduloCodigo: ModuloCodigo): Promise<UserAccesoModulo[]> {
  if (usaApi('admin')) {
    const filas = await api.get<Api<'GET', '/sociedades/{sociedad_id}/modulos/{codigo}/accesos'>>(
      `/sociedades/${sociedadId}/modulos/${moduloCodigo}/accesos`,
    )
    return filas.map(({ membresia_id, usuario_id, habilitado, ...u }) => ({
      ...u, id: usuario_id, membresiaId: membresia_id, tieneAcceso: habilitado,
    }))
  }
  const supabase = getSupabaseClient()

  const { data: modulo, error: errModulo } = await supabase
    .from('cat_modulo')
    .select('id')
    .eq('codigo', moduloCodigo)
    .single()
  if (errModulo) throw errModulo

  const { data: membresias, error: errMemb } = await supabase
    .from('membresia')
    .select('id, cat_rol(nombre), usuario!inner(id, nombre, apellido, email)')
    .eq('sociedad_id', sociedadId)
    .eq('activa', true)
  if (errMemb) throw errMemb

  const filas = (membresias ?? []) as unknown as {
    id: string
    usuario: { id: string; nombre: string; apellido: string; email: string }
    cat_rol: { nombre: string }
  }[]
  const membresiaIds = filas.map((m) => m.id)

  const { data: accesos, error: errAcc } = membresiaIds.length > 0
    ? await supabase
        .from('membresia_modulo')
        .select('membresia_id, habilitado')
        .eq('modulo_id', modulo.id)
        .in('membresia_id', membresiaIds)
    : { data: [] as { membresia_id: string; habilitado: boolean }[], error: null }
  if (errAcc) throw errAcc

  const habilitados = new Set((accesos ?? []).filter((a) => a.habilitado).map((a) => a.membresia_id))

  return filas.map((m) => ({
    id: m.usuario.id,
    membresiaId: m.id,
    nombre: m.usuario.nombre,
    apellido: m.usuario.apellido,
    email: m.usuario.email,
    rol: m.cat_rol.nombre,
    tieneAcceso: habilitados.has(m.id),
  }))
}
