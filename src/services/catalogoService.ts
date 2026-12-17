import { api, usaApi } from '../lib/api'
import { getSupabaseClient } from '../lib/supabase'
import type { Api, RutaApi } from '../types/api'

/**
 * Caché en memoria por tabla de catálogo. Se guarda la Promise la primera vez
 * que se pide: así incluso llamadas simultáneas reutilizan el mismo request.
 * Los catálogos casi nunca cambian dentro de una sesión.
 */
const cache = new Map<string, Promise<unknown>>()

function cached<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit) return hit as Promise<T>
  const p = fetcher()
  cache.set(key, p)
  // Si falla, limpiar para que el siguiente intento reintente
  p.catch(() => cache.delete(key))
  return p
}

/** `{ id, nombre }`, ordenado por nombre: lo mismo por los dos caminos. */
export type ItemCatalogo = Api<'GET', '/catalogos/razas'>[number]

type RutaCatalogo = Extract<
  RutaApi,
  '/catalogos/tipos-consulta' | '/catalogos/partes-cuerpo' | '/catalogos/razas' | '/catalogos/pelajes'
>

/**
 * WEB-020: con el flag `catalogos` va por la API (API-050); si no, la tabla de Supabase.
 * La clave de caché no incluye el camino: el flag no cambia dentro de una sesión.
 */
function catalogo(tabla: string, ruta: RutaCatalogo): Promise<ItemCatalogo[]> {
  return cached(tabla, async () => {
    if (usaApi('catalogos')) {
      return api.get<Api<'GET', RutaCatalogo>>(ruta)
    }
    const { data, error } = await getSupabaseClient()
      .from(tabla)
      .select('id, nombre')
      .order('nombre')
    if (error) throw error
    return (data ?? []) as ItemCatalogo[]
  })
}

export const catalogoService = {
  tiposConsulta: () => catalogo('cat_tipo_consulta', '/catalogos/tipos-consulta'),
  partesCuerpo: () => catalogo('cat_parte_cuerpo', '/catalogos/partes-cuerpo'),
  razas: () => catalogo('cat_raza', '/catalogos/razas'),
  pelajes: () => catalogo('cat_pelaje', '/catalogos/pelajes'),
}

/** Solo para tests. */
export const _internals = { limpiarCache: () => cache.clear() }
