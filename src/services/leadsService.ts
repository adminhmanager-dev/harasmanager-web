import { api, usaApi } from '../lib/api'
import { getSupabaseClient } from '../lib/supabase'
import type { Api, ApiBody } from '../types/api'

// WEB-028: con el flag `legales` va por la API (API-064). `POST /leads` es público: la landing
// funciona sin sesión (el cliente no manda Authorization si no hay token).

export type LeadEstado =
  | 'nuevo'
  | 'contactado'
  | 'demo_agendada'
  | 'demo_realizada'
  | 'convertido'
  | 'perdido'

export interface LeadInput {
  nombre: string
  email: string
  telefono: string
  nombre_establecimiento: string
  cantidad_animales: string
  modulos_interes: string[]
  mensaje: string
}

export interface LeadManualInput {
  nombre: string
  email: string
  telefono: string
  nombre_establecimiento: string
  cantidad_animales: string
  modulos_interes: string[]
  mensaje: string
  estado: LeadEstado
  responsable: string
  notas: string
}

export interface LeadCompleto {
  id: string
  nombre: string
  email: string
  telefono: string | null
  nombre_establecimiento: string
  cantidad_animales: string | null
  modulos_interes: string[] | null
  mensaje: string | null
  estado: LeadEstado
  responsable: string | null
  origen: 'landing' | 'manual'
  notas: string | null
  created_at: string
  updated_at: string | null
}

export async function insertarLead(data: LeadInput): Promise<void> {
  if (usaApi('legales')) {
    // `origen` y `estado` los fija la API.
    const body: ApiBody<'POST', '/leads'> = data
    await api.post('/leads', body)
    return
  }
  const supabase = getSupabaseClient()
  const { error } = await supabase
    .from('lead')
    .insert([{ ...data, origen: 'landing', estado: 'nuevo' }])
  if (error) throw error
}

export async function crearLeadManual(data: LeadManualInput): Promise<void> {
  if (usaApi('legales')) {
    const body: ApiBody<'POST', '/superadmin/leads'> = data
    await api.post('/superadmin/leads', body)
    return
  }
  const supabase = getSupabaseClient()
  const { error } = await supabase
    .from('lead')
    .insert([{ ...data, origen: 'manual' }])
  if (error) throw error
}

export async function actualizarLead(
  id: string,
  campos: Partial<Pick<LeadCompleto, 'estado' | 'responsable' | 'telefono' | 'notas'>>
): Promise<void> {
  if (usaApi('legales')) {
    const body: ApiBody<'PATCH', '/superadmin/leads/{lead_id}'> = campos
    await api.patch(`/superadmin/leads/${id}`, body)
    return
  }
  const supabase = getSupabaseClient()
  const { error } = await supabase
    .from('lead')
    .update({ ...campos, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

/** Todos los leads, los más nuevos primero (panel del superadmin). */
export async function listarLeads(): Promise<LeadCompleto[]> {
  if (usaApi('legales')) {
    return (await api.get<Api<'GET', '/superadmin/leads'>>('/superadmin/leads')) as LeadCompleto[]
  }
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('lead')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as LeadCompleto[]
}
