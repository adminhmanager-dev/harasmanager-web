import type { AuditoriaItem, CambioCampo, FiltrosAuditoria } from '../../../services/auditoriaService'
import { hoyAR, sumarDias } from '../../../utils/fecha'

export const OPERACIONES: Record<string, string> = { INSERT: 'Alta', UPDATE: 'Cambio', DELETE: 'Baja' }
export const ORIGENES: Record<string, string> = {
  api: 'API', supabase: 'Supabase directo', job: 'Job', sistema_api: 'Sistema (API)', sistema: 'Sistema (base)',
}

const CLAVES = ['tabla', 'registro_id', 'operacion', 'usuario_id', 'sociedad_id', 'origen', 'request_id', 'desde', 'hasta'] as const
export type ClaveFiltro = (typeof CLAVES)[number]

/** Sin tabla, registro ni request la API exige fechas: por defecto, los últimos 7 días. */
export function leerFiltros(p: URLSearchParams, hoy = hoyAR()): FiltrosAuditoria {
  const f: Partial<Record<ClaveFiltro, string>> = {}
  for (const k of CLAVES) {
    const v = p.get(k)
    if (v) f[k] = v
  }
  if (!f.tabla && !f.registro_id && !f.request_id) {
    f.hasta ??= hoy
    f.desde ??= sumarDias(f.hasta, -6)
  }
  return f as FiltrosAuditoria // valores fuera de los enums los rechaza la API con un 422 legible
}

export const quien = (i: Pick<AuditoriaItem, 'usuario_email' | 'usuario_id' | 'job' | 'origen'>): string =>
  i.usuario_email ?? i.usuario_id ?? (i.job ? `job ${i.job}` : ORIGENES[i.origen ?? ''] ?? '—')

const esHuella = (v: unknown): boolean => typeof v === 'string' && v.startsWith('sha256:')

/** De los textos clínicos se guarda una huella: se puede decir si cambió, nunca qué decía. */
export function mostrarValor(v: unknown): string {
  if (v === null || v === undefined) return '—'
  if (esHuella(v)) return 'contenido protegido'
  if (typeof v === 'boolean') return v ? 'sí' : 'no'
  return typeof v === 'object' ? JSON.stringify(v) : String(v)
}

export type FilaDiff = CambioCampo & { protegido: boolean }

export function filasDiff(operacion: string, cambios: CambioCampo[]): { visibles: FilaDiff[]; iguales: FilaDiff[] } {
  const filas = cambios.map((c) => ({ ...c, protegido: esHuella(c.antes) || esHuella(c.despues) }))
  if (operacion !== 'UPDATE') return { visibles: filas, iguales: [] }
  return { visibles: filas.filter((c) => c.cambio), iguales: filas.filter((c) => !c.cambio) }
}
