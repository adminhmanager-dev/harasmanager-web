import type { EventoSeguridad, FiltrosEventos } from '../../../services/seguridadService'
import { hoyAR, sumarDias } from '../../../utils/fecha'

export type Evento = EventoSeguridad
export type Severidad = Evento['severidad']

export const SEVERIDADES: Record<Severidad, { nombre: string; clase: string }> = {
  baja: { nombre: 'Baja', clase: 'text-zinc-400' },
  media: { nombre: 'Media', clase: 'text-zinc-200' },
  alta: { nombre: 'Alta', clase: 'text-amber-400' },
  critica: { nombre: 'Crítica', clase: 'font-semibold text-red-400' },
}

export const TIPOS: Record<string, string> = {
  acceso_denegado: 'Acceso denegado',
  accion_superadmin: 'Acción de superadmin',
  auditoria_alterada: 'Auditoría alterada',
  email_cambiado: 'Email cambiado',
  export_auditoria: 'Export de auditoría',
  fuera_de_sociedad: 'Recurso de otra empresa',
  lectura_auditoria: 'Lectura de auditoría',
  modulo_cambiado: 'Módulo cambiado',
  rate_limit: 'Demasiados pedidos',
  rol_cambiado: 'Rol cambiado',
  sin_rls: 'Escritura sin RLS',
  token_invalido: 'Token inválido',
  usuario_eliminado: 'Usuario eliminado',
}

// Umbrales de la spec (METRICAS-TRAZABILIDAD.md §4 del repo api). Suman `repeticiones`.
const VENTANA_MS = 10 * 60_000
const MAX_DENEGADOS_POR_USUARIO = 20
const MAX_TOKENS_POR_IP = 50
const DESBORDADO = '<desbordado>'

/**
 * Id de cada evento que supera un umbral → por qué. Mira solo los eventos que recibe: si hay páginas sin
 * cargar puede haber más.
 */
export function eventosSobreUmbral(eventos: Evento[]): Map<string, string> {
  const marcados = new Map<string, string>()
  const grupos = new Map<string, { eventos: Evento[]; maximo: number; razon: string }>()

  for (const e of eventos) {
    if (e.severidad === 'critica') marcados.set(e.id, 'Evento crítico')
    else if (e.ip_prefijo === DESBORDADO) marcados.set(e.id, 'Demasiados orígenes distintos en un minuto')

    const denegado = e.tipo === 'acceso_denegado' || e.tipo === 'fuera_de_sociedad'
    const [clave, maximo, razon] = denegado && e.usuario_id
      ? [`u:${e.usuario_id}`, MAX_DENEGADOS_POR_USUARIO, `${MAX_DENEGADOS_POR_USUARIO} o más accesos rechazados del mismo usuario en 10 minutos`] as const
      : e.tipo === 'token_invalido' && e.ip_prefijo
        ? [`ip:${e.ip_prefijo}`, MAX_TOKENS_POR_IP, `${MAX_TOKENS_POR_IP} o más tokens inválidos de la misma red en 10 minutos`] as const
        : [null, 0, ''] as const
    if (clave === null) continue
    const g = grupos.get(clave) ?? { eventos: [], maximo, razon }
    g.eventos.push(e)
    grupos.set(clave, g)
  }

  for (const { eventos: propios, maximo, razon } of grupos.values()) {
    const orden = propios
      .map((e) => ({ e, t: new Date(e.created_at).getTime() }))
      .sort((a, b) => a.t - b.t)
    let inicio = 0
    let suma = 0
    for (let fin = 0; fin < orden.length; fin++) {
      suma += orden[fin].e.repeticiones
      while (orden[fin].t - orden[inicio].t > VENTANA_MS) suma -= orden[inicio++].e.repeticiones
      if (suma < maximo) continue
      for (let i = inicio; i <= fin; i++) if (!marcados.has(orden[i].e.id)) marcados.set(orden[i].e.id, razon)
    }
  }
  return marcados
}

const CLAVES = ['tipo', 'severidad', 'usuario_id', 'sociedad_id', 'desde', 'hasta'] as const
export type ClaveFiltro = (typeof CLAVES)[number]

/** Por defecto, los últimos 7 días. */
export function leerFiltros(p: URLSearchParams, hoy = hoyAR()): FiltrosEventos {
  const f: Partial<Record<ClaveFiltro, string>> = {}
  for (const k of CLAVES) {
    const v = p.get(k)
    if (v) f[k] = v
  }
  f.hasta ??= hoy
  f.desde ??= sumarDias(f.hasta, -6)
  return f as FiltrosEventos // valores fuera de los enums los rechaza la API con un 422 legible
}

/** Los críticos no se resuelven solos: el aviso dura un mes. */
export const DIAS_AVISO_CRITICO = 30
