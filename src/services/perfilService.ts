import { api, usaApi } from '../lib/api'
import { getSupabaseClient } from '../lib/supabase'
import type { Api } from '../types/api'

export interface Perfil {
  id: string
  nombre: string
  apellido: string
  email: string
  telefono: string | null
  rol: string | null
  /** NULL en los usuarios registrados antes de que el DNI fuera obligatorio. */
  dni: string | null
  matricula: string | null
}

/** Con qué arranca la app: el rol global y, si es miembro de alguna, la sociedad más antigua. */
export interface SesionInicial {
  rolGlobal: string | null
  sociedad: { id: string; nombre: string; activa: boolean } | null
  rolSociedad: string | null
}

export const perfilService = {
  /** Solo por la API (WEB-030); el camino Supabase vive en `useAuth.cargarPerfilProd` hasta WEB-050. */
  async obtenerSesion(): Promise<SesionInicial> {
    const { rol, membresias } = await api.get<Api<'GET', '/me'>>('/me')
    const m = membresias.at(0) // vienen ordenadas por antigüedad
    return {
      rolGlobal: rol,
      sociedad: m ? { id: m.sociedad_id, nombre: m.sociedad_nombre, activa: m.sociedad_activa } : null,
      rolSociedad: m?.rol ?? null,
    }
  },

  /** Perfil del usuario logueado. La RLS ya limita el SELECT a `id = auth.uid()`. */
  async obtenerMio(usuarioId: string): Promise<Perfil> {
    if (usaApi('sociedades')) return api.get<Api<'GET', '/me/perfil'>>('/me/perfil')
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('usuario')
      .select('id, nombre, apellido, email, telefono, rol, dni, matricula')
      .eq('id', usuarioId)
      .single()
    if (error) throw error
    return data as Perfil
  },
}
