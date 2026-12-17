import { api, usaApi } from '../lib/api'
import { getSupabaseClient } from '../lib/supabase'
import type { Api } from '../types/api'

/**
 * Notificaciones in-app. La tabla es genérica a propósito: el primer emisor es
 * el plan sanitario compartido, pero la idea es que después la usen
 * transferencias, accesos y vencimientos.
 *
 * Nadie escribe acá desde el cliente — no hay policy de INSERT. Las crean las
 * funciones SECURITY DEFINER, dentro de la misma transacción que el hecho que
 * se está notificando.
 *
 * WEB-028: con el flag `alertas` va por la API (API-060, `/me/notificaciones`), que también
 * limita a las últimas 20 y filtra por el usuario del token.
 */
export interface Notificacion {
  id:         string
  tipo:       string
  titulo:     string
  cuerpo:     string | null
  link:       string | null
  leida:      boolean
  created_at: string
}

const LIMITE = 20

export const notificacionService = {
  /** Las últimas del usuario logueado (vía RLS). */
  async listar(): Promise<Notificacion[]> {
    if (usaApi('alertas')) {
      return api.get<Api<'GET', '/me/notificaciones'>>('/me/notificaciones')
    }
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('notificacion')
      .select('id, tipo, titulo, cuerpo, link, leida, created_at')
      .order('created_at', { ascending: false })
      .limit(LIMITE)
    if (error) throw error
    return (data ?? []) as Notificacion[]
  },

  async marcarLeida(id: string): Promise<void> {
    if (usaApi('alertas')) {
      await api.post(`/me/notificaciones/${id}/leida`)
      return
    }
    const supabase = getSupabaseClient()
    const { error } = await supabase.from('notificacion').update({ leida: true }).eq('id', id)
    if (error) throw error
  },

  async marcarTodasLeidas(): Promise<void> {
    if (usaApi('alertas')) {
      await api.post<Api<'POST', '/me/notificaciones/leidas'>>('/me/notificaciones/leidas')
      return
    }
    const supabase = getSupabaseClient()
    const { error } = await supabase
      .from('notificacion')
      .update({ leida: true })
      .eq('leida', false)
    if (error) throw error
  },
}
