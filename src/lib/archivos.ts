/**
 * Archivos por la API (WEB-031, ADR-006 del repo api): la API valida el permiso y devuelve una URL
 * firmada; el archivo viaja directo entre el navegador y Storage.
 */
import type { Api, ApiBody } from '../types/api'
import { api } from './api'

type Pedido = ApiBody<'POST', '/archivos/signed-url'>
type Bucket = Pedido['bucket']

const firmar = (pedido: Pedido) => api.post<Api<'POST', '/archivos/signed-url'>>('/archivos/signed-url', pedido)

/** URL para mostrar el archivo, o cadena vacía si no existe o no se pudo generar. */
export async function urlDeLectura(bucket: Bucket, path: string): Promise<string> {
  try {
    return (await firmar({ bucket, path, operacion: 'leer' })).url ?? ''
  } catch {
    return ''
  }
}

export async function subirArchivo(bucket: Bucket, path: string, file: Blob, cacheControl?: string): Promise<void> {
  const { url } = await firmar({ bucket, path, operacion: 'subir' })
  const headers: Record<string, string> = { 'Content-Type': file.type || 'application/octet-stream' }
  if (cacheControl) headers['Cache-Control'] = cacheControl
  const res = url ? await fetch(url, { method: 'PUT', headers, body: file }) : null
  if (!res?.ok) throw new Error('No se pudo subir el archivo. Probá de nuevo.')
}

export async function borrarArchivo(bucket: Bucket, path: string): Promise<void> {
  await firmar({ bucket, path, operacion: 'borrar' })
}
