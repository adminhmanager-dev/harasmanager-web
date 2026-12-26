import { api, usaApi } from '../lib/api'
import { getSupabaseClient } from '../lib/supabase'
import { useAuthStore } from '../store/authStore'
import type { Api, ApiBody } from '../types/api'

// Flag `sociedades` (WEB-027; las dos operaciones del veterinario, WEB-064).

export interface SociedadItem {
  id: string
  nombre: string
}

export interface TransferirPayload {
  caballoIds: string[]
  tipo: 'registrada' | 'no_registrada'
  sociedadDestinoId?: string
  sociedadDestinoNombre?: string
  entidadNombre?: string
}

export const transferEmpresaService = {
  async listarSociedades(excludeId: string): Promise<SociedadItem[]> {
    if (usaApi('sociedades')) {
      const visibles = await api.get<Api<'GET', '/sociedades/mias'>>('/sociedades/mias')
      return visibles.filter((s) => s.id !== excludeId)
    }
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('sociedad')
      .select('id, nombre')
      .neq('id', excludeId)
      .order('nombre')
    if (error) throw error
    return data as SociedadItem[]
  },

  /** Para veterinarios: lista todas las sociedades activas (sin exclusión) */
  async listarTodasSociedades(): Promise<SociedadItem[]> {
    if (usaApi('sociedades')) return api.get<Api<'GET', '/vet/sociedades'>>('/vet/sociedades')
    const supabase = getSupabaseClient()
    const { data, error } = await supabase.rpc('get_sociedades_activas')
    if (error) throw error
    return (data ?? []) as SociedadItem[]
  },

  async transferir(payload: TransferirPayload): Promise<void> {
    if (usaApi('sociedades')) {
      const origen = useAuthStore.getState().sociedadActiva?.id
      if (!origen) throw new Error('No hay una sociedad activa.')
      const body: ApiBody<'POST', '/sociedades/{sociedad_id}/caballos/transferir'> = {
        caballo_ids: payload.caballoIds,
        tipo: payload.tipo,
        sociedad_destino_id: payload.tipo === 'registrada' ? payload.sociedadDestinoId : null,
      }
      await api.post(`/sociedades/${origen}/caballos/transferir`, body)
      return
    }
    const supabase = getSupabaseClient()
    if (payload.tipo === 'registrada' && payload.sociedadDestinoId) {
      const { error } = await supabase
        .from('caballo')
        .update({ sociedad_id: payload.sociedadDestinoId })
        .in('id', payload.caballoIds)
      if (error) throw error
    } else {
      const { error } = await supabase
        .from('caballo')
        .update({ activo: false })
        .in('id', payload.caballoIds)
      if (error) throw error
    }
  },

  /** Para veterinarios: transfiere caballos propios (vet_owner_id) a una organización */
  async transferirVet(caballoIds: string[], sociedadDestinoId: string): Promise<void> {
    if (usaApi('sociedades')) {
      const body: ApiBody<'POST', '/vet/caballos/transferir'> = {
        caballo_ids: caballoIds,
        sociedad_destino_id: sociedadDestinoId,
      }
      await api.post('/vet/caballos/transferir', body)
      return
    }
    const supabase = getSupabaseClient()
    const { error } = await supabase.rpc('transferir_caballos_vet', {
      p_caballo_ids: caballoIds,
      p_sociedad_destino_id: sociedadDestinoId,
    })
    if (error) throw error
  },
}
