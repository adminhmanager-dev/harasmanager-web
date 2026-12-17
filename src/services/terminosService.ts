import { api, usaApi } from '../lib/api'
import { getSupabaseClient } from '../lib/supabase'
import type { Api } from '../types/api'

// WEB-028: con el flag `legales` va por la API (API-064). `GET /terminos/vigentes` ya dice si el
// usuario del token aceptó la versión vigente; las firmas no cambian para que App.tsx no se toque.
async function vigentesApi(): Promise<Api<'GET', '/terminos/vigentes'>> {
  return api.get<Api<'GET', '/terminos/vigentes'>>('/terminos/vigentes')
}

export interface TerminosVigentes {
  id: string
  version: number
  titulo: string
  contenido: string
}

/** Devuelve los términos activos o null si no hay ninguno. */
export async function getTerminosVigentes(): Promise<TerminosVigentes | null> {
  if (usaApi('legales')) {
    // Igual que el camino Supabase: cualquier error se trata como "no hay términos".
    const t = await vigentesApi().catch(() => null)
    return t ? { id: t.id, version: t.version, titulo: t.titulo, contenido: t.contenido } : null
  }
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('terminos_condiciones')
    .select('id, version, titulo, contenido')
    .eq('activo', true)
    .single()

  if (error || !data) return null
  return data as TerminosVigentes
}

/** Verifica si el usuario ya aceptó la versión vigente. */
export async function usuarioAceptoTerminos(
  usuarioId: string,
  versionId: string
): Promise<boolean> {
  if (usaApi('legales')) {
    // La API responde por el usuario del token (`usuarioId` es el mismo).
    const t = await vigentesApi().catch(() => null)
    return !!t && t.id === versionId && t.aceptado
  }
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('terminos_aceptacion')
    .select('id')
    .eq('usuario_id', usuarioId)
    .eq('version_id', versionId)
    .maybeSingle()

  if (error) return false
  return !!data
}

/** Registra la aceptación del usuario para una versión de términos. */
export async function aceptarTerminos(
  usuarioId: string,
  versionId: string
): Promise<void> {
  if (usaApi('legales')) {
    await api.post(`/terminos/${versionId}/aceptar`)
    return
  }
  const supabase = getSupabaseClient()
  const { error } = await supabase
    .from('terminos_aceptacion')
    .insert({ usuario_id: usuarioId, version_id: versionId })

  if (error) throw new Error(error.message)
}
