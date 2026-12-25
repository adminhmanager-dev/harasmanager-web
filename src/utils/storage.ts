import { usaApi } from '../lib/api'
import { urlDeLectura } from '../lib/archivos'
import { getSupabaseClient } from '../lib/supabase'

/** Duración de las signed URLs en segundos (1 hora). */
const SIGNED_URL_TTL = 3600

const PREFIJO_PUBLICO = '/storage/v1/object/public/caballos/'

/** Path relativo al bucket, venga como path o como URL pública legacy completa. */
export function pathImagenConsulta(imagenUrl: string): string {
  const idx = imagenUrl.indexOf(PREFIJO_PUBLICO)
  return idx === -1 ? imagenUrl : imagenUrl.slice(idx + PREFIJO_PUBLICO.length)
}

/**
 * Dado un valor de `imagen_url` (que puede ser una URL pública legacy o un
 * path relativo al bucket), devuelve una signed URL válida para mostrar la
 * imagen. Devuelve cadena vacía si no se puede generar.
 *
 * URLs legacy tienen la forma:
 *   https://<project>.supabase.co/storage/v1/object/public/caballos/consultas/...
 * Paths nuevos son simplemente:
 *   consultas/<caballoId>/<timestamp>.<ext>
 */
export async function resolveImagenConsultaUrl(
  imagenUrl: string | null | undefined,
): Promise<string> {
  if (!imagenUrl) return ''
  if (usaApi('archivos')) return urlDeLectura('caballos', pathImagenConsulta(imagenUrl))

  const supabase = getSupabaseClient()
  const { data, error } = await supabase.storage
    .from('caballos')
    .createSignedUrl(pathImagenConsulta(imagenUrl), SIGNED_URL_TTL)

  if (error || !data?.signedUrl) return ''
  return data.signedUrl
}
