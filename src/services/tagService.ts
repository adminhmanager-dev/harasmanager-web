import { api, usaApi } from '../lib/api'
import { getSupabaseClient } from '../lib/supabase'
import { useAuthStore } from '../store/authStore'
import type { Api, ApiBody } from '../types/api'

// WEB-022: con el flag `tags` va por la API (API-050 catálogo, API-054 asignaciones).
const porApi = () => usaApi('tags')
/** Tope de `AsignacionMasivaTagIn.caballo_ids`. */
const LOTE_MASIVO = 500

// =============================================================================
// Tags de caballos — migración 20260802120000
// =============================================================================
// Catálogo `cat_tag` + relación M:N `caballo_tag`. Arranca con un solo tag
// ("Jugador"), pero el modelo permite sumar otros sin tocar el frontend.
// =============================================================================

export interface Tag {
  id:     number
  nombre: string
  color:  string | null
  activo: boolean
}

/** Nombre del tag que marca a los caballos elegibles para un torneo. */
export const TAG_JUGADOR = 'Jugador'

/**
 * Categorías que admiten tags: todas.
 * "Asignable a caballos y yeguas" se lee como cualquier equino, macho o
 * hembra — no como una restricción por categoría (confirmado 2026-08-02).
 */
export const CATEGORIAS_CON_TAGS: string[] = ['Caballo', 'Yegua', 'Padrillo', 'Potrillo']

export const tagService = {
  async listar(): Promise<Tag[]> {
    if (porApi()) return api.get<Api<'GET', '/catalogos/tags'>>('/catalogos/tags')
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('cat_tag')
      .select('id, nombre, color, activo')
      .eq('activo', true)
      .order('nombre')
    if (error) throw error
    return (data ?? []) as Tag[]
  },

  /** Tags asignados, agrupados por caballo. */
  async porCaballos(caballoIds: string[]): Promise<Map<string, Tag[]>> {
    const mapa = new Map<string, Tag[]>()
    if (caballoIds.length === 0) return mapa

    if (porApi()) {
      // La API no tiene lectura en lote: una por caballo (el único uso hoy es `deCaballo`).
      const tags = await Promise.all(
        caballoIds.map((id) => api.get<Api<'GET', '/caballos/{caballo_id}/tags'>>(`/caballos/${id}/tags`)),
      )
      caballoIds.forEach((id, i) => {
        if (tags[i].length > 0) mapa.set(id, tags[i])
      })
      return mapa
    }

    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('caballo_tag')
      .select('caballo_id, cat_tag(id, nombre, color, activo)')
      .in('caballo_id', caballoIds)
    if (error) throw error

    for (const fila of (data ?? []) as unknown as { caballo_id: string; cat_tag: Tag | null }[]) {
      if (!fila.cat_tag) continue
      const actuales = mapa.get(fila.caballo_id) ?? []
      actuales.push(fila.cat_tag)
      mapa.set(fila.caballo_id, actuales)
    }
    return mapa
  },

  async deCaballo(caballoId: string): Promise<Tag[]> {
    return (await this.porCaballos([caballoId])).get(caballoId) ?? []
  },

  /**
   * Pone o saca un tag en varios caballos de una. Usado por la edición masiva
   * del panel de caballos: es la forma práctica de marcar los animales que van
   * a un torneo sin abrir la ficha de cada uno.
   */
  async asignarMasivo(caballoIds: string[], tagId: number, asignar: boolean): Promise<void> {
    if (caballoIds.length === 0) return

    if (porApi()) {
      // La firma no trae el contexto: el vet va por /vet, el resto por su sociedad activa.
      const { rol, sociedadActiva } = useAuthStore.getState()
      const ruta =
        rol === 'veterinario' || !sociedadActiva
          ? '/vet/caballos/tags'
          : `/sociedades/${sociedadActiva.id}/caballos/tags`
      for (let i = 0; i < caballoIds.length; i += LOTE_MASIVO) {
        const body: ApiBody<'POST', '/vet/caballos/tags'> = {
          caballo_ids: caballoIds.slice(i, i + LOTE_MASIVO),
          tag_id: tagId,
          asignar,
        }
        await api.post(ruta, body)
      }
      return
    }

    const supabase = getSupabaseClient()

    if (!asignar) {
      const { error } = await supabase
        .from('caballo_tag')
        .delete()
        .in('caballo_id', caballoIds)
        .eq('tag_id', tagId)
      if (error) throw error
      return
    }

    // Los caballos que ya tenían el tag se ignoran en vez de fallar por PK.
    const { error } = await supabase
      .from('caballo_tag')
      .upsert(
        caballoIds.map((caballo_id) => ({ caballo_id, tag_id: tagId })),
        { onConflict: 'caballo_id,tag_id', ignoreDuplicates: true },
      )
    if (error) throw error
  },

  /** Reemplaza los tags del caballo por la lista recibida. */
  async guardar(caballoId: string, tagIds: number[]): Promise<void> {
    if (porApi()) {
      const body: ApiBody<'PUT', '/caballos/{caballo_id}/tags'> = { tag_ids: tagIds }
      await api.put(`/caballos/${caballoId}/tags`, body)
      return
    }
    const supabase = getSupabaseClient()

    const { data: actuales, error: errorLectura } = await supabase
      .from('caballo_tag')
      .select('tag_id')
      .eq('caballo_id', caballoId)
    if (errorLectura) throw errorLectura

    const previos  = new Set(((actuales ?? []) as { tag_id: number }[]).map((t) => t.tag_id))
    const deseados = new Set(tagIds)

    const aBorrar  = [...previos].filter((id) => !deseados.has(id))
    const aAgregar = [...deseados].filter((id) => !previos.has(id))

    if (aBorrar.length > 0) {
      const { error } = await supabase
        .from('caballo_tag')
        .delete()
        .eq('caballo_id', caballoId)
        .in('tag_id', aBorrar)
      if (error) throw error
    }

    if (aAgregar.length > 0) {
      const { error } = await supabase
        .from('caballo_tag')
        .insert(aAgregar.map((tag_id) => ({ caballo_id: caballoId, tag_id })))
      if (error) throw error
    }
  },
}
