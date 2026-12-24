// Auditoría del superadmin (WEB-062). Solo existe por la API: por PostgREST no se puede leer (ADR-015).
import { api } from '../lib/api'
import type { Api, ApiQuery, Schema } from '../types/api'

export type AuditoriaItem = Schema<'AuditoriaItem'>
export type AuditoriaDetalle = Schema<'AuditoriaDetalle'>
export type CambioCampo = Schema<'CambioCampo'>
export type Traza = Schema<'TrazaOut'>
export interface Pagina<T> { items: T[]; siguiente: string | null }

type Query = ApiQuery<'GET', '/superadmin/auditoria'>
export type TablaAuditada = NonNullable<Query['tabla']>
/** Filtros del listado, con los nombres que usan la API y la URL de la pantalla. */
export type FiltrosAuditoria = Omit<Query, 'limit' | 'cursor'>

export const TABLAS_AUDITADAS: readonly TablaAuditada[] = [
  'acceso_vet', 'acceso_vet_sociedad', 'alerta', 'alerta_caballo', 'caballo', 'caballo_tag', 'campo',
  'cat_chip_obs', 'cat_modulo', 'cat_tag', 'cat_trabajo_sanitario', 'cria_ecografia',
  'cria_estado_transicion', 'cria_evento_reproductivo', 'cria_flushing', 'cria_padrillo_preferido',
  'cria_parametro', 'cria_plazo_vet', 'cria_recordatorio', 'cria_registro_clinico', 'cria_regla_recordatorio',
  'cria_reprogramacion', 'cria_seguimiento_gestacion', 'cria_transferencia', 'embrion', 'historial_clinico',
  'historial_medicamento', 'historial_parte_afectada', 'lead', 'membresia', 'membresia_modulo',
  'pago_veterinario', 'plan_suscripcion_vet', 'propiedad', 'propietario', 'sociedad', 'sociedad_modulo',
  'suscripcion_veterinario', 'terminos_aceptacion', 'terminos_condiciones', 'torneo', 'torneo_asignacion',
  'torneo_jugador', 'trabajo_sanitario', 'trabajo_sanitario_caballo', 'usuario', 'usuario_modulo',
  'venta_caballo',
]

// Copia de `TABLAS_SIN_MOTIVO` de la API, que no la expone. Si allá cambia, no se filtra nada: la API
// igual rechaza el detalle sin motivo.
const SIN_MOTIVO: ReadonlySet<string> = new Set<TablaAuditada>([
  'sociedad_modulo', 'membresia_modulo', 'usuario_modulo', 'caballo_tag',
  'torneo', 'torneo_asignacion', 'torneo_jugador',
])
export const MOTIVO_MINIMO = 10

export const pideMotivo = (tabla: string | null | undefined): boolean => !tabla || !SIN_MOTIVO.has(tabla)
export const motivoValido = (motivo: string): boolean => motivo.trim().length >= MOTIVO_MINIMO

/** El id completo que copia el botón de "Código de soporte"; tolera guiones, espacios y mayúsculas. */
export function leerCodigoSoporte(texto: string): string | null {
  const id = texto.replace(/[\s-]/g, '').toLowerCase()
  return /^[0-9a-f]{32}$/.test(id) ? id : null
}

export function query(valores: Record<string, unknown>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(valores)) if (v !== null && v !== undefined && v !== '') q.set(k, String(v))
  return q.size > 0 ? `?${q}` : ''
}

function exigirMotivo(tabla: string | null | undefined, motivo: string) {
  if (pideMotivo(tabla) && !motivoValido(motivo)) {
    throw new Error(`Para ver estos datos hay que indicar un motivo de al menos ${MOTIVO_MINIMO} caracteres.`)
  }
}

export const auditoriaService = {
  /** Sin contenido: qué cambió, cuándo y quién. Los datos solo salen en `detalle` y en el export. */
  async listar(filtros: FiltrosAuditoria, cursor: string | null = null): Promise<Pagina<AuditoriaItem>> {
    return api.get<Api<'GET', '/superadmin/auditoria'>>(`/superadmin/auditoria${query({ ...filtros, cursor })}`)
  },

  async lineaDeTiempo(tabla: string, registroId: string, cursor: string | null = null): Promise<Pagina<AuditoriaItem>> {
    return api.get<Api<'GET', '/superadmin/auditoria/registro/{tabla}/{registro_id}'>>(
      `/superadmin/auditoria/registro/${tabla}/${encodeURIComponent(registroId)}${query({ cursor })}`,
    )
  },

  /** Antes y después. Sin un motivo válido ni siquiera se hace el pedido. */
  async detalle(item: Pick<AuditoriaItem, 'id' | 'tabla'>, motivo = ''): Promise<AuditoriaDetalle> {
    exigirMotivo(item.tabla, motivo)
    return api.get<Api<'GET', '/superadmin/auditoria/{auditoria_id}'>>(
      `/superadmin/auditoria/${item.id}${query({ motivo: motivo.trim() })}`,
    )
  },

  async exportar(filtros: FiltrosAuditoria, opciones: { incluirDatos: boolean; motivo?: string }): Promise<Blob> {
    const motivo = opciones.motivo ?? ''
    if (opciones.incluirDatos) exigirMotivo(filtros.tabla, motivo)
    return api.archivo(`/superadmin/auditoria/export${query({
      ...filtros,
      incluir_datos: opciones.incluirDatos || null,
      motivo: opciones.incluirDatos ? motivo.trim() : null,
    })}`)
  },

  /** Todo lo que dejó un pedido: cambios, eventos de seguridad y jobs. */
  async traza(requestId: string): Promise<Traza> {
    return api.get<Api<'GET', '/superadmin/trazas/{request_id}'>>(`/superadmin/trazas/${requestId}`)
  },
}
