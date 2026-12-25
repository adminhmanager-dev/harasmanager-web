import { api, usaApi } from '../lib/api'
import { getSupabaseClient } from '../lib/supabase'
import type { Api, ApiBody, Schema } from '../types/api'
import { mensajeError } from '../utils/error'
import type {
  CatTrabajoSanitario,
  TrabajoSanitario,
  NuevoTrabajoSanitarioPayload,
  EstadoCaballoTrabajo,
  CaballoSinAcceso,
  ItemPlanSanitario,
  CaballoDelPlan,
  NuevoPlanSanitario,
} from '../types/sanidad'

// ── Camino API (WEB-025) ─────────────────────────────────────────────────────

const porApi = () => usaApi('sanidad')

/** Trabajo de la API con los embeds que leen las pantallas (`creador`, `caballos[].caballo`). */
const aTrabajo = (t: Schema<'TrabajoOut'>): TrabajoSanitario => ({
  ...t,
  estado:     t.estado as TrabajoSanitario['estado'],
  creado_por: t.creado_por ?? '',
  created_at: t.created_at ?? '',
  updated_at: t.created_at ?? '',
  // Llega el nombre completo en un solo texto; la pantalla muestra nombre + apellido.
  creador:    t.creador ? { nombre: t.creador, apellido: '', rol: null } : null,
  caballos:   t.caballos.map((c) => ({
    id:           c.id,
    trabajo_id:   c.trabajo_id,
    caballo_id:   c.caballo_id,
    excluido:     c.excluido,
    estado:       c.estado as EstadoCaballoTrabajo | null,
    historial_id: c.historial_id,
    caballo: c.caballo_nombre || c.numero_registro
      ? {
          nombre:          c.caballo_nombre ?? '',
          numero_registro: c.numero_registro,
          campo:           c.campo_nombre ? { nombre: c.campo_nombre } : null,
        }
      : undefined,
  })),
})

/**
 * Los caballos elegidos, agrupados por dueño: cada grupo es un trabajo aparte. La clave `''` son los
 * caballos propios del veterinario (sin sociedad), que van a un plan suyo en vez de a una empresa.
 */
function agruparPorDuenio(caballos: CaballoDelPlan[]): Map<string, string[]> {
  const grupos = new Map<string, string[]>()
  for (const c of caballos) {
    const duenio = c.sociedad_id ?? ''
    grupos.set(duenio, [...(grupos.get(duenio) ?? []), c.id])
  }
  return grupos
}

/** Cuántos dueños distintos hay en la selección (= trabajos que se crean por cada fila del plan). */
export const contarDuenios = (caballos: CaballoDelPlan[]): number => agruparPorDuenio(caballos).size

export const sanidadService = {
  /** Catálogo de trabajos: globales + los de la sociedad. */
  async listarCatalogo(sociedadId: string): Promise<CatTrabajoSanitario[]> {
    if (porApi()) {
      return api.get<Api<'GET', '/sociedades/{sociedad_id}/sanidad/catalogo'>>(`/sociedades/${sociedadId}/sanidad/catalogo`)
    }
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('cat_trabajo_sanitario')
      .select('*')
      .eq('activo', true)
      .or(`sociedad_id.is.null,sociedad_id.eq.${sociedadId}`)
      .order('nombre')
    if (error) throw error
    return data as CatTrabajoSanitario[]
  },

  /** Catálogo global (para veterinarios, que no tienen sociedad fija). */
  async listarCatalogoGlobales(): Promise<CatTrabajoSanitario[]> {
    if (porApi()) {
      return api.get<Api<'GET', '/catalogos/trabajos-sanitarios'>>('/catalogos/trabajos-sanitarios')
    }
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('cat_trabajo_sanitario')
      .select('*')
      .eq('activo', true)
      .is('sociedad_id', null)
      .order('nombre')
    if (error) throw error
    return data as CatTrabajoSanitario[]
  },

  /** Trabajos del veterinario autenticado (los que creó — vía RLS). */
  async listarTrabajosVet(): Promise<TrabajoSanitario[]> {
    if (porApi()) return (await api.get<Api<'GET', '/vet/sanidad/trabajos'>>('/vet/sanidad/trabajos')).map(aTrabajo)
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('trabajo_sanitario')
      .select(`
        *,
        caballos:trabajo_sanitario_caballo(
          id, trabajo_id, caballo_id, excluido, estado, historial_id,
          caballo:caballo_id(nombre, numero_registro, campo:campo_id(nombre))
        )
      `)
      .order('fecha_programada', { ascending: false })
    if (error) throw error
    return data as TrabajoSanitario[]
  },

  /**
   * Trabajos de la sociedad con su lista de caballos.
   *
   * Trae el creador para que el admin vea qué veterinario le programó un
   * trabajo sobre sus caballos. El embed funciona porque
   * `authenticated_read_veterinarios` deja leer las filas de vets, y
   * `usuario_select_admin` las de la propia sociedad — al revés (un vet
   * leyendo a un admin) la RLS lo niega, por eso `listarTrabajosVet` resuelve
   * el origen por empresa y no por persona.
   */
  async listarTrabajos(sociedadId: string): Promise<TrabajoSanitario[]> {
    if (porApi()) {
      const filas = await api.get<Api<'GET', '/sociedades/{sociedad_id}/sanidad/trabajos'>>(
        `/sociedades/${sociedadId}/sanidad/trabajos`,
      )
      return filas.map(aTrabajo)
    }
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('trabajo_sanitario')
      .select(`
        *,
        creador:usuario!creado_por(nombre, apellido, rol),
        caballos:trabajo_sanitario_caballo(
          id, trabajo_id, caballo_id, excluido, estado, historial_id,
          caballo:caballo_id(nombre, numero_registro, campo:campo_id(nombre))
        )
      `)
      .eq('sociedad_id', sociedadId)
      .order('fecha_programada', { ascending: false })
    if (error) throw error
    return data as TrabajoSanitario[]
  },

  /** Crea el trabajo y su lista de caballos. */
  async crearTrabajo(
    payload: NuevoTrabajoSanitarioPayload,
    caballoIds: string[],
  ): Promise<TrabajoSanitario> {
    const supabase = getSupabaseClient()
    const { data: trabajo, error } = await supabase
      .from('trabajo_sanitario')
      .insert(payload)
      .select('*')
      .single()
    if (error) throw error

    if (caballoIds.length > 0) {
      const filas = caballoIds.map((cid) => ({ trabajo_id: trabajo.id, caballo_id: cid }))
      const { error: errCab } = await supabase.from('trabajo_sanitario_caballo').insert(filas)
      if (errCab) {
        throw new Error(
          `El trabajo se creó pero no se pudo cargar la lista de caballos: ${mensajeError(errCab)}`,
          { cause: errCab },
        )
      }
    }
    return trabajo as TrabajoSanitario
  },

  /**
   * Crea varios trabajos de una (ej: 3 vacunas en 3 fechas) para un mismo grupo
   * de caballos. Cada item lleva su propia lista porque, cuando el veterinario
   * mezcla empresas, el grupo se desdobla en un trabajo por sociedad.
   */
  async crearTrabajos(
    items: { payload: NuevoTrabajoSanitarioPayload; caballoIds: string[] }[],
  ): Promise<TrabajoSanitario[]> {
    if (items.length === 0) return []
    const supabase = getSupabaseClient()

    // Todos los trabajos de la misma carga comparten plan: así se abren después
    // como una sola grilla caballo × trabajo.
    const planId = crypto.randomUUID()
    const { data: trabajos, error } = await supabase
      .from('trabajo_sanitario')
      .insert(items.map((i) => ({ plan_id: planId, ...i.payload })))
      .select('*')
    if (error) throw error

    // PostgREST devuelve las filas en el mismo orden en que se insertaron.
    const filas = (trabajos as TrabajoSanitario[]).flatMap((t, idx) =>
      items[idx].caballoIds.map((cid) => ({ trabajo_id: t.id, caballo_id: cid })),
    )
    if (filas.length > 0) {
      const { error: errCab } = await supabase.from('trabajo_sanitario_caballo').insert(filas)
      if (errCab) {
        throw new Error(
          `Los planes se crearon pero no se pudo cargar la lista de caballos: ${mensajeError(errCab)}`,
          { cause: errCab },
        )
      }
    }
    return trabajos as TrabajoSanitario[]
  },

  /**
   * Caballos del grupo a los que `vetId` todavía no tiene acceso. Es lo que
   * alimenta el cartel de confirmación antes de compartir un plan.
   */
  async caballosSinAcceso(vetId: string, caballoIds: string[]): Promise<CaballoSinAcceso[]> {
    if (caballoIds.length === 0) return []
    if (porApi()) {
      const body: ApiBody<'POST', '/sanidad/caballos-sin-acceso'> = { vet_id: vetId, caballo_ids: caballoIds }
      return api.post<Api<'POST', '/sanidad/caballos-sin-acceso'>>('/sanidad/caballos-sin-acceso', body)
    }
    const supabase = getSupabaseClient()
    const { data, error } = await supabase.rpc('caballos_sin_acceso_vet', {
      p_vet_id:      vetId,
      p_caballo_ids: caballoIds,
    })
    if (error) throw error
    return (data ?? []) as CaballoSinAcceso[]
  },

  /**
   * Crea el plan que se armó en el modal: un trabajo por cada fila y por cada dueño de los caballos
   * elegidos (cuando el veterinario mezcla empresas, el grupo se desdobla).
   */
  async crearPlan(plan: NuevoPlanSanitario): Promise<string> {
    const grupos = [...agruparPorDuenio(plan.caballos)]
    const items = plan.trabajos.flatMap((t) =>
      grupos.map(([duenio, caballoIds]): ItemPlanSanitario => ({
        sociedad_id:      duenio || null,
        nombre:           t.nombre,
        fecha_programada: t.fecha,
        tratamiento:      t.tratamiento,
        observaciones:    plan.observaciones,
        caballo_ids:      caballoIds,
      })))
    return sanidadService.crearPlanCompartido(items, plan.vetId, plan.otorgarAcceso)
  },

  /**
   * Crea el plan entero y, si viene `vetId`, lo comparte con ese veterinario en
   * la misma transacción: plan + caballos + accesos + notificación. Si el vet no
   * tiene acceso a algún caballo y `otorgarAcceso` es false, la función levanta
   * excepción y no queda nada creado.
   *
   * Devuelve el `plan_id` que agrupa los trabajos.
   */
  async crearPlanCompartido(
    items: ItemPlanSanitario[],
    vetId: string | null,
    otorgarAcceso: boolean,
  ): Promise<string> {
    if (porApi()) {
      const body: ApiBody<'POST', '/sanidad/planes'> = { items, vet_id: vetId, otorgar_acceso: otorgarAcceso }
      return (await api.post<Api<'POST', '/sanidad/planes'>>('/sanidad/planes', body)).plan_id
    }
    const supabase = getSupabaseClient()
    const { data, error } = await supabase.rpc('crear_plan_sanitario_compartido', {
      p_items:          items,
      p_vet_id:         vetId,
      p_otorgar_acceso: otorgarAcceso,
    })
    if (error) throw error
    return data as string
  },

  /**
   * Comparte trabajos ya creados. Devuelve cuántos accesos nuevos se otorgaron.
   */
  async compartirTrabajos(
    trabajoIds: string[],
    vetId: string,
    otorgarAcceso: boolean,
  ): Promise<number> {
    if (porApi()) {
      const body: ApiBody<'POST', '/sanidad/trabajos/compartir'> = {
        trabajo_ids: trabajoIds, vet_id: vetId, otorgar_acceso: otorgarAcceso,
      }
      return (await api.post<Api<'POST', '/sanidad/trabajos/compartir'>>('/sanidad/trabajos/compartir', body)).cantidad
    }
    const supabase = getSupabaseClient()
    const { data, error } = await supabase.rpc('compartir_trabajos_con_vet', {
      p_trabajo_ids:    trabajoIds,
      p_vet_id:         vetId,
      p_otorgar_acceso: otorgarAcceso,
    })
    if (error) throw error
    return (data as number) ?? 0
  },

  /** Los trabajos de un plan, con sus caballos: las columnas de la grilla. */
  async listarPlan(planId: string): Promise<TrabajoSanitario[]> {
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('trabajo_sanitario')
      .select(`
        *,
        caballos:trabajo_sanitario_caballo(
          id, trabajo_id, caballo_id, excluido, estado, historial_id,
          caballo:caballo_id(nombre, numero_registro, campo:campo_id(nombre))
        )
      `)
      .eq('plan_id', planId)
      .order('created_at', { ascending: true })
    if (error) throw error
    return data as TrabajoSanitario[]
  },

  /**
   * Guarda el resultado de cada celda del plan. Solo los 'realizado' escriben en
   * el historial clínico; devuelve cuántas filas de historial se crearon.
   */
  async cerrarPlan(
    items: { caballoRowId: string; estado: EstadoCaballoTrabajo }[],
  ): Promise<number> {
    if (porApi()) {
      if (items.length === 0) return 0
      const body: ApiBody<'POST', '/sanidad/planes/cerrar'> = {
        items: items.map((i) => ({ caballo_row_id: i.caballoRowId, estado: i.estado })),
      }
      return (await api.post<Api<'POST', '/sanidad/planes/cerrar'>>('/sanidad/planes/cerrar', body)).cantidad
    }
    const supabase = getSupabaseClient()
    const { data, error } = await supabase.rpc('cerrar_plan_sanitario', {
      p_items: items.map((i) => ({ caballo_row_id: i.caballoRowId, estado: i.estado })),
    })
    if (error) throw error
    return (data as number) ?? 0
  },

  /**
   * Crea un plan nuevo en otra fecha con lo que quedó pendiente: un trabajo por
   * cada tipo que tenga pendientes, solo con esos caballos.
   */
  async reprogramarPendientes(
    grupos: { trabajo: TrabajoSanitario; caballoIds: string[] }[],
    fecha: string,
    creadoPor: string,
  ): Promise<TrabajoSanitario[]> {
    const conCaballos = grupos.filter((g) => g.caballoIds.length > 0)
    if (conCaballos.length === 0) return []
    return sanidadService.crearTrabajos(
      conCaballos.map((g) => ({
        payload: {
          // Uno de los dos va en NULL — lo exige `trabajo_sanitario_duenio_check`.
          sociedad_id:      g.trabajo.sociedad_id,
          vet_owner_id:     g.trabajo.vet_owner_id,
          nombre:           g.trabajo.nombre,
          fecha_programada: fecha,
          tratamiento:      g.trabajo.tratamiento,
          observaciones:    g.trabajo.observaciones,
          creado_por:       creadoPor,
          compartido_con:   g.trabajo.compartido_con,
        },
        caballoIds: g.caballoIds,
      })),
    )
  },

  /**
   * Deja pendientes las celdas elegidas y arma con ellas un plan nuevo en `fecha`: un trabajo por
   * cada tipo, con sus caballos. Devuelve cuántos trabajos se crearon.
   */
  async posponerCeldas(
    celdas: { caballoRowId: string; caballoId: string; trabajo: TrabajoSanitario }[],
    fecha: string,
    creadoPor: string,
  ): Promise<number> {
    await sanidadService.cerrarPlan(celdas.map((c) => ({ caballoRowId: c.caballoRowId, estado: 'pendiente' })))

    const porTrabajo = new Map<string, { trabajo: TrabajoSanitario; caballoIds: string[] }>()
    for (const c of celdas) {
      const g = porTrabajo.get(c.trabajo.id) ?? { trabajo: c.trabajo, caballoIds: [] }
      g.caballoIds.push(c.caballoId)
      porTrabajo.set(c.trabajo.id, g)
    }
    const grupos = [...porTrabajo.values()]
    if (grupos.length === 0) return 0

    if (porApi()) {
      const body: ApiBody<'POST', '/sanidad/planes/reprogramar-pendientes'> = {
        fecha,
        grupos: grupos.map((g) => ({ trabajo_id: g.trabajo.id, caballo_ids: g.caballoIds })),
      }
      await api.post('/sanidad/planes/reprogramar-pendientes', body)
      return grupos.length
    }
    return (await sanidadService.reprogramarPendientes(grupos, fecha, creadoPor)).length
  },

  /**
   * Marca el trabajo como realizado. `excluidoRowIds` son ids de
   * `trabajo_sanitario_caballo` a excluir (no se les carga el trabajo).
   * Devuelve la cantidad de caballos a los que se cargó el historial.
   */
  async completarTrabajo(trabajoId: string, excluidoRowIds: string[]): Promise<number> {
    if (porApi()) {
      const body: ApiBody<'POST', '/sanidad/trabajos/{trabajo_id}/completar'> = { excluido_row_ids: excluidoRowIds }
      return (await api.post<Api<'POST', '/sanidad/trabajos/{trabajo_id}/completar'>>(
        `/sanidad/trabajos/${trabajoId}/completar`, body,
      )).cantidad
    }
    const supabase = getSupabaseClient()
    if (excluidoRowIds.length > 0) {
      const { error: errExc } = await supabase
        .from('trabajo_sanitario_caballo')
        .update({ excluido: true })
        .in('id', excluidoRowIds)
      if (errExc) throw errExc
    }
    const { data, error } = await supabase.rpc('completar_trabajo_sanitario', {
      p_trabajo_id: trabajoId,
    })
    if (error) throw error
    return (data as number) ?? 0
  },

  /**
   * Edita un trabajo todavía pendiente: nombre, fecha, tratamiento u
   * observaciones. No toca `compartido_con` (eso va por `compartirTrabajos`,
   * que además resuelve los accesos del veterinario).
   */
  async actualizarTrabajo(
    trabajoId: string,
    campos: Partial<Pick<TrabajoSanitario, 'nombre' | 'fecha_programada' | 'tratamiento' | 'observaciones'>>,
  ): Promise<void> {
    if (porApi()) {
      const { nombre, fecha_programada, tratamiento, observaciones } = campos
      const body: ApiBody<'PATCH', '/sanidad/trabajos/{trabajo_id}'> = {
        nombre, fecha_programada, tratamiento, observaciones,
      }
      await api.patch(`/sanidad/trabajos/${trabajoId}`, body)
      return
    }
    const supabase = getSupabaseClient()
    const { error } = await supabase
      .from('trabajo_sanitario')
      .update(campos)
      .eq('id', trabajoId)
    if (error) throw error
  },

  /**
   * Mueve trabajos enteros a otra fecha, sin partir el plan ni tocar los
   * caballos: es "posponer todo" en vez de marcar pendiente casillero por
   * casillero. Solo aplica a los que siguen pendientes.
   */
  async reprogramarTrabajos(trabajoIds: string[], fecha: string): Promise<void> {
    if (trabajoIds.length === 0) return
    if (porApi()) {
      const body: ApiBody<'POST', '/sanidad/trabajos/reprogramar'> = { trabajo_ids: trabajoIds, fecha }
      await api.post('/sanidad/trabajos/reprogramar', body)
      return
    }
    const supabase = getSupabaseClient()
    const { error } = await supabase
      .from('trabajo_sanitario')
      .update({ fecha_programada: fecha })
      .in('id', trabajoIds)
      .eq('estado', 'pendiente')
    if (error) throw error
  },

  /**
   * Reemplaza la lista de caballos de un trabajo pendiente. Las filas que
   * siguen se dejan como están para no perder lo ya marcado.
   */
  async sincronizarCaballos(trabajoId: string, caballoIds: string[]): Promise<void> {
    if (porApi()) {
      const body: ApiBody<'PUT', '/sanidad/trabajos/{trabajo_id}/caballos'> = { caballo_ids: caballoIds }
      await api.put(`/sanidad/trabajos/${trabajoId}/caballos`, body)
      return
    }
    const supabase = getSupabaseClient()
    const { data: actuales, error: errLeer } = await supabase
      .from('trabajo_sanitario_caballo')
      .select('id, caballo_id')
      .eq('trabajo_id', trabajoId)
    if (errLeer) throw errLeer

    const previos  = (actuales ?? []) as { id: string; caballo_id: string }[]
    const quedan   = new Set(caballoIds)
    const aBorrar  = previos.filter((p) => !quedan.has(p.caballo_id)).map((p) => p.id)
    const yaEstaban = new Set(previos.map((p) => p.caballo_id))
    const aSumar   = caballoIds.filter((id) => !yaEstaban.has(id))

    if (aBorrar.length > 0) {
      const { error } = await supabase.from('trabajo_sanitario_caballo').delete().in('id', aBorrar)
      if (error) throw error
    }
    if (aSumar.length > 0) {
      const { error } = await supabase
        .from('trabajo_sanitario_caballo')
        .insert(aSumar.map((cid) => ({ trabajo_id: trabajoId, caballo_id: cid })))
      if (error) throw error
    }
  },

  /**
   * Borra el trabajo y, en cascada, su lista de caballos. La RLS solo lo deja
   * pasar si sigue pendiente (o si quien borra es el admin de la empresa / el
   * vet dueño), así que nunca se lleva puesto un historial ya cargado.
   */
  async eliminarTrabajos(trabajoIds: string[]): Promise<void> {
    if (trabajoIds.length === 0) return
    if (porApi()) {
      await Promise.all(trabajoIds.map((id) => api.delete<void>(`/sanidad/trabajos/${id}`)))
      return
    }
    const supabase = getSupabaseClient()
    const { error } = await supabase.from('trabajo_sanitario').delete().in('id', trabajoIds)
    if (error) throw error
  },

  /**
   * Trabajos sanitarios en los que participa un caballo (pendientes, realizados
   * y cancelados). Devuelve el trabajo completo más la fila de la relación para
   * saber el estado individual del caballo en ese trabajo.
   */
  async listarPorCaballo(caballoId: string): Promise<TrabajoSanitario[]> {
    if (porApi()) {
      const filas = await api.get<Api<'GET', '/caballos/{caballo_id}/sanidad/trabajos'>>(
        `/caballos/${caballoId}/sanidad/trabajos`,
      )
      return filas.map(aTrabajo)
    }
    const supabase = getSupabaseClient()
    const { data, error } = await supabase
      .from('trabajo_sanitario')
      .select(`
        *,
        creador:usuario!creado_por(nombre, apellido, rol),
        caballos:trabajo_sanitario_caballo!inner(
          id, trabajo_id, caballo_id, excluido, estado, historial_id,
          caballo:caballo_id(nombre, numero_registro, campo:campo_id(nombre))
        )
      `)
      .eq('caballos.caballo_id', caballoId)
      .order('fecha_programada', { ascending: false })
    if (error) throw error
    return data as TrabajoSanitario[]
  },

  async cancelarTrabajo(trabajoId: string): Promise<void> {
    if (porApi()) {
      await api.post(`/sanidad/trabajos/${trabajoId}/cancelar`)
      return
    }
    const supabase = getSupabaseClient()
    const { error } = await supabase
      .from('trabajo_sanitario')
      .update({ estado: 'cancelado' })
      .eq('id', trabajoId)
    if (error) throw error
  },
}
