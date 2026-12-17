import { getSupabaseClient } from '../lib/supabase'

// WEB-022: sin camino API. API-051 no hizo `GET /sociedades/{id}/marca` porque la tabla `marca`
// no existe en producción (drift, ver MODELO-DATOS.md del repo api). Queda por Supabase.
export interface Marca {
  id: string
  nombre: string
  dominio_email?: string | null
}

export const marcaService = {
  async listar(sociedadId: string): Promise<Marca[]> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('marca')
      .select('id, nombre, dominio_email')
      .eq('sociedad_id', sociedadId)
      .eq('activa', true)
      .order('nombre')
    if (error) throw error
    return (data ?? []) as Marca[]
  },
}
