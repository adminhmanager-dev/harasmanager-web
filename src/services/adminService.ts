import { api, usaApi } from '../lib/api'
import { getSupabaseClient } from '../lib/supabase'
import { useAuthStore } from '../store/authStore'
import type { Api, ApiBody } from '../types/api'

// WEB-027: `sociedades` para los miembros y `admin` para los accesos de veterinario (API-061).

/** Los accesos cuelgan de la sociedad en la API; las pantallas siempre operan sobre la activa. */
function sociedadActual(): string {
  const id = useAuthStore.getState().sociedadActiva?.id
  if (!id) throw new Error('No hay una sociedad activa.')
  return id
}

/** La RLS puede ocultar el perfil del veterinario; el acceso se lista igual, para poder revocarlo. */
const VET_DESCONOCIDO = { nombre: 'Veterinario', apellido: '', email: '' }

export interface VeterinarioPlataforma {
  id: string
  nombre: string
  apellido: string
  email: string
}

export async function getVeterinariosPlataforma(): Promise<VeterinarioPlataforma[]> {
  if (usaApi('admin')) {
    return api.get<Api<'GET', '/sociedades/{sociedad_id}/veterinarios'>>(
      `/sociedades/${sociedadActual()}/veterinarios`,
    )
  }
  const supabase = getSupabaseClient()
  // Usamos RPC con SECURITY DEFINER para bypasear RLS — los vets no tienen
  // membresía en la org del admin, por lo que una query directa devolvería vacío
  const { data, error } = await supabase.rpc('get_veterinarios_plataforma')
  if (error) throw error
  return (data ?? []) as VeterinarioPlataforma[]
}

export interface UsuarioAdmin {
  id: string
  nombre: string
  apellido: string
  email: string
  telefono?: string
  rol: string
  activo: boolean
}

export interface AccesoVet {
  id: string
  vet_id: string
  vet: { nombre: string; apellido: string; email: string }
  caballo_id: string | null
  caballo: { nombre: string; numero_registro?: string; fecha_nacimiento?: string } | null
  activo: boolean
}

export interface NuevoAccesoPayload {
  vet_id: string
  caballo_id: string
}

// ── Usuarios ─────────────────────────────────────────────────────────────────

export async function getUsuarios(_sociedadId: string): Promise<UsuarioAdmin[]> {
  if (usaApi('sociedades')) {
    const filas = await api.get<Api<'GET', '/sociedades/{sociedad_id}/miembros'>>(`/sociedades/${_sociedadId}/miembros`)
    return filas.map(({ membresia_id: _m, telefono, ...u }) => ({ ...u, telefono: telefono ?? undefined }))
  }
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('membresia')
    .select(`
      activa,
      cat_rol!rol_id(nombre),
      usuario!inner(id, nombre, apellido, email, telefono, activo)
    `)
    .eq('sociedad_id', _sociedadId)
    .eq('activa', true)
  if (error) throw error

  return ((data ?? []) as unknown as {
    cat_rol?: { nombre: string } | { nombre: string }[] | null
    usuario: { id: string; nombre: string; apellido: string; email: string; telefono?: string | null; activo: boolean }
  }[]).map((m) => {
    // cat_rol puede venir como objeto o array según la versión de PostgREST
    const catRol = Array.isArray(m.cat_rol) ? m.cat_rol[0] : m.cat_rol
    return {
      id: m.usuario.id,
      nombre: m.usuario.nombre,
      apellido: m.usuario.apellido,
      email: m.usuario.email,
      telefono: m.usuario.telefono ?? undefined,
      rol: catRol?.nombre ?? '',
      activo: m.usuario.activo,
    }
  }).filter((u) => u.rol !== '')
}

// ── Accesos veterinario ───────────────────────────────────────────────────────

export async function getAccesosVet(_sociedadId: string): Promise<AccesoVet[]> {
  if (usaApi('admin')) {
    const filas = await api.get<Api<'GET', '/sociedades/{sociedad_id}/accesos-vet'>>(`/sociedades/${_sociedadId}/accesos-vet`)
    return filas.map((a) => ({
      ...a,
      vet: a.vet ?? VET_DESCONOCIDO,
      caballo: { nombre: a.caballo.nombre, numero_registro: a.caballo.numero_registro ?? undefined },
    }))
  }
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('acceso_vet')
    .select(`
      id, vet_id, caballo_id, activo,
      usuario:vet_id(nombre, apellido, email),
      caballo:caballo_id(nombre, numero_registro, fecha_nacimiento)
    `)
    .eq('activo', true)
  if (error) throw error

  return ((data ?? []) as unknown as {
    id: string; vet_id: string; usuario: AccesoVet['vet']
    caballo_id: string | null; caballo: AccesoVet['caballo']; activo: boolean
  }[]).map((a) => ({
    id: a.id,
    vet_id: a.vet_id,
    vet: a.usuario,
    caballo_id: a.caballo_id,
    caballo: a.caballo,
    activo: a.activo,
  }))
}

export async function revocarAcceso(accesoId: string): Promise<void> {
  if (usaApi('admin')) return revocarAccesosBulk([accesoId])
  const supabase = getSupabaseClient()
  const { error } = await supabase
    .from('acceso_vet')
    .update({ activo: false })
    .eq('id', accesoId)
  if (error) throw error
}

export async function revocarAccesosBulk(ids: string[]): Promise<void> {
  if (usaApi('admin')) {
    const body: ApiBody<'POST', '/sociedades/{sociedad_id}/accesos-vet/revocar'> = { ids }
    await api.post(`/sociedades/${sociedadActual()}/accesos-vet/revocar`, body) // todo o nada
    return
  }
  await Promise.all(ids.map((id) => revocarAcceso(id)))
}

export async function otorgarAccesosBulk(
  vetId: string,
  caballoIds: string[],
  otorgadoPor: string
): Promise<void> {
  if (usaApi('admin')) {
    // `otorgado_por` lo pone la API desde el token.
    const body: ApiBody<'POST', '/sociedades/{sociedad_id}/accesos-vet'> = { vet_id: vetId, caballo_ids: caballoIds }
    await api.post(`/sociedades/${sociedadActual()}/accesos-vet`, body)
    return
  }
  await Promise.all(caballoIds.map((id) => otorgarAcceso({ vet_id: vetId, caballo_id: id }, otorgadoPor)))
}

export async function otorgarAcceso(
  payload: NuevoAccesoPayload,
  otorgadoPor: string
): Promise<void> {
  if (usaApi('admin')) return otorgarAccesosBulk(payload.vet_id, [payload.caballo_id], otorgadoPor)
  const supabase = getSupabaseClient()
  const { error } = await supabase.from('acceso_vet').upsert({
    vet_id: payload.vet_id,
    caballo_id: payload.caballo_id,
    otorgado_por: otorgadoPor,
    activo: true,
  }, { onConflict: 'vet_id,caballo_id' })
  if (error) throw error
}

// ── Acceso total vet → sociedad ─────────────────────────────────────────────

export interface AccesoVetSociedad {
  id: string
  vet_id: string
  sociedad_id: string
  vet: { nombre: string; apellido: string; email: string }
  activo: boolean
}

export async function getAccesosTotales(sociedadId: string): Promise<AccesoVetSociedad[]> {
  if (usaApi('admin')) {
    const filas = await api.get<Api<'GET', '/sociedades/{sociedad_id}/accesos-vet-sociedad'>>(
      `/sociedades/${sociedadId}/accesos-vet-sociedad`,
    )
    return filas.map((a) => ({ ...a, vet: a.vet ?? VET_DESCONOCIDO }))
  }
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('acceso_vet_sociedad')
    .select(`
      id, vet_id, sociedad_id, activo,
      usuario:vet_id(nombre, apellido, email)
    `)
    .eq('sociedad_id', sociedadId)
    .eq('activo', true)
  if (error) throw error

  return ((data ?? []) as unknown as {
    id: string; vet_id: string; sociedad_id: string; activo: boolean
    usuario: AccesoVetSociedad['vet']
  }[]).map((a) => ({
    id: a.id,
    vet_id: a.vet_id,
    sociedad_id: a.sociedad_id,
    vet: a.usuario,
    activo: a.activo,
  }))
}

export async function otorgarAccesoTotal(
  vetId: string,
  sociedadId: string,
  otorgadoPor: string
): Promise<void> {
  if (usaApi('admin')) {
    const body: ApiBody<'POST', '/sociedades/{sociedad_id}/accesos-vet-sociedad'> = { vet_id: vetId }
    await api.post(`/sociedades/${sociedadId}/accesos-vet-sociedad`, body)
    return
  }
  const supabase = getSupabaseClient()
  const { error } = await supabase.from('acceso_vet_sociedad').upsert({
    vet_id: vetId,
    sociedad_id: sociedadId,
    otorgado_por: otorgadoPor,
    activo: true,
  }, { onConflict: 'vet_id,sociedad_id' })
  if (error) throw error
}

export async function revocarAccesoTotal(accesoId: string): Promise<void> {
  if (usaApi('admin')) {
    await api.delete(`/sociedades/${sociedadActual()}/accesos-vet-sociedad/${accesoId}`)
    return
  }
  const supabase = getSupabaseClient()
  const { error } = await supabase
    .from('acceso_vet_sociedad')
    .update({ activo: false })
    .eq('id', accesoId)
  if (error) throw error
}
