import { api, usaApi } from '../lib/api'
import { getSupabaseClient } from '../lib/supabase'
import type { Api, ApiBody } from '../types/api'

// WEB-022: con el flag `campos` va por la API (API-053). La API ya devuelve `caballos_count`
// (activos), así que el conteo deja de ser una query por campo.
const porApi = () => usaApi('campos')
type CampoApi = Api<'GET', '/vet/campos'>[number]
const sinConteo = ({ caballos_count: _c, ...campo }: CampoApi): Campo => campo

export interface CampoConConteo extends Campo {
  caballos_count: number
}

export interface Campo {
  id: string
  nombre: string
  descripcion?: string | null
  /** NULL en los campos propios de un veterinario. */
  sociedad_id: string | null
  /** NULL en los campos de una sociedad. Un campo tiene sociedad o vet, nunca ambos. */
  vet_owner_id?: string | null
}

const COLUMNAS = 'id, nombre, descripcion, sociedad_id, vet_owner_id'

/** Cuenta los caballos activos asignados a cada campo. */
async function conConteo(campos: Campo[]): Promise<CampoConConteo[]> {
  const supabase = getSupabaseClient()
  return Promise.all(
    campos.map(async (c) => {
      const { count } = await supabase
        .from('caballo')
        .select('*', { count: 'exact', head: true })
        .eq('campo_id', c.id)
        .eq('activo', true)
      return { ...c, caballos_count: count ?? 0 }
    })
  )
}

export const campoService = {
  async listar(sociedadId: string): Promise<Campo[]> {
    if (porApi()) {
      const campos = await api.get<Api<'GET', '/sociedades/{sociedad_id}/campos'>>(
        `/sociedades/${sociedadId}/campos`,
      )
      return campos.map(sinConteo)
    }
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('campo')
      .select(COLUMNAS)
      .eq('sociedad_id', sociedadId)
      .order('nombre')
    if (error) throw error
    return data ?? []
  },

  /** Campos propios del veterinario, para agrupar sus caballos sin sociedad. */
  async listarDelVeterinario(vetId: string): Promise<Campo[]> {
    // Con el flag, la API toma al vet del token (`vetId` es el mismo).
    if (porApi()) return (await api.get<Api<'GET', '/vet/campos'>>('/vet/campos')).map(sinConteo)
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('campo')
      .select(COLUMNAS)
      .eq('vet_owner_id', vetId)
      .order('nombre')
    if (error) throw error
    return data ?? []
  },

  async crear(nombre: string, descripcion: string | undefined, sociedadId: string): Promise<Campo> {
    if (porApi()) {
      const body: ApiBody<'POST', '/sociedades/{sociedad_id}/campos'> = {
        nombre: nombre.trim(),
        descripcion: descripcion?.trim() || null,
      }
      return sinConteo(
        await api.post<Api<'POST', '/sociedades/{sociedad_id}/campos'>>(`/sociedades/${sociedadId}/campos`, body),
      )
    }
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('campo')
      .insert({ nombre: nombre.trim(), descripcion: descripcion?.trim() || null, sociedad_id: sociedadId })
      .select(COLUMNAS)
      .single()
    if (error) throw error
    return data
  },

  async crearParaVet(nombre: string, descripcion: string | undefined, vetId: string): Promise<Campo> {
    if (porApi()) {
      const body: ApiBody<'POST', '/vet/campos'> = { nombre: nombre.trim(), descripcion: descripcion?.trim() || null }
      return sinConteo(await api.post<Api<'POST', '/vet/campos'>>('/vet/campos', body))
    }
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('campo')
      .insert({ nombre: nombre.trim(), descripcion: descripcion?.trim() || null, vet_owner_id: vetId })
      .select(COLUMNAS)
      .single()
    if (error) throw error
    return data
  },

  async listarConConteo(sociedadId: string): Promise<CampoConConteo[]> {
    if (porApi()) {
      return api.get<Api<'GET', '/sociedades/{sociedad_id}/campos'>>(`/sociedades/${sociedadId}/campos`)
    }
    return conConteo(await campoService.listar(sociedadId))
  },

  async listarConConteoDelVeterinario(vetId: string): Promise<CampoConConteo[]> {
    if (porApi()) return api.get<Api<'GET', '/vet/campos'>>('/vet/campos')
    return conConteo(await campoService.listarDelVeterinario(vetId))
  },

  async actualizar(id: string, nombre: string, descripcion: string | undefined): Promise<void> {
    if (porApi()) {
      const body: ApiBody<'PATCH', '/campos/{campo_id}'> = { nombre: nombre.trim(), descripcion: descripcion?.trim() || null }
      await api.patch(`/campos/${id}`, body)
      return
    }
    const supabase = getSupabaseClient()
    const { error } = await supabase
      .from('campo')
      .update({ nombre: nombre.trim(), descripcion: descripcion?.trim() || null })
      .eq('id', id)
    if (error) throw error
  },

  async eliminar(id: string): Promise<void> {
    // Igual que el camino viejo: saca los caballos del campo y después lo borra.
    if (porApi()) {
      await api.delete(`/campos/${id}?desasignar=true`)
      return
    }
    const supabase = getSupabaseClient()
    // Desasignar caballos primero
    await supabase.from('caballo').update({ campo_id: null }).eq('campo_id', id)
    const { error } = await supabase.from('campo').delete().eq('id', id)
    if (error) throw error
  },

  async asignarCaballo(caballoId: string, campoId: string | null): Promise<void> {
    if (porApi()) {
      const body: ApiBody<'PUT', '/caballos/{caballo_id}/campo'> = { campo_id: campoId }
      await api.put(`/caballos/${caballoId}/campo`, body)
      return
    }
    const supabase = getSupabaseClient()
    const { error } = await supabase
      .from('caballo')
      .update({ campo_id: campoId })
      .eq('id', caballoId)
    if (error) throw error
  },
}
