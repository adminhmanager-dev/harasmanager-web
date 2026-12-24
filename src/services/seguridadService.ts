// Seguridad y salud del sistema (WEB-063). Solo existe por la API.
import { api } from '../lib/api'
import type { Api, ApiBody, ApiQuery, Schema } from '../types/api'
import { query, type Pagina } from './auditoriaService'

export type EventoSeguridad = Schema<'EventoItem'>
export type Salud = Schema<'SaludOut'>
export type VerificacionDia = Schema<'VerificacionDia'>
export type FiltrosEventos = Omit<ApiQuery<'GET', '/superadmin/eventos-seguridad'>, 'limit' | 'cursor'>

const POR_PAGINA = 200 // los umbrales se calculan sobre lo cargado: conviene traer de a mucho

export const seguridadService = {
  async eventos(filtros: FiltrosEventos, cursor: string | null = null, limit = POR_PAGINA): Promise<Pagina<EventoSeguridad>> {
    return api.get<Api<'GET', '/superadmin/eventos-seguridad'>>(
      `/superadmin/eventos-seguridad${query({ ...filtros, limit, cursor })}`,
    )
  },

  async salud(): Promise<Salud> {
    return api.get<Api<'GET', '/superadmin/salud'>>('/superadmin/salud')
  },

  /** Recalcula el sello de cada día del rango (hasta 31 días, una vez por minuto). */
  async verificar(desde: string, hasta: string): Promise<VerificacionDia[]> {
    const body: ApiBody<'POST', '/superadmin/auditoria/verificar'> = { desde, hasta }
    return api.post<Api<'POST', '/superadmin/auditoria/verificar'>>('/superadmin/auditoria/verificar', body)
  },
}
