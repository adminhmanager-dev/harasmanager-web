/**
 * Respuestas de la API del centro de cría → tipos que ya consumen las pantallas (WEB-023).
 *
 * La API devuelve filas planas (`caballo_nombre`, `padrillo_nombre`, `veterinario`) y las pantallas
 * leen los embeds de PostgREST (`caballo.nombre`). Se traduce acá para no tocar componentes.
 */
import type { Schema } from '../types/api'
import type {
  Ecografia,
  Embrion,
  EmbrionConSeguimiento,
  EstadoEmbrion,
  EstadoRecordatorio,
  Flushing,
  PadrilloPreferido,
  RecordatorioCria,
  RegistroClinicoCria,
  ResultadoEcografia,
  RolReproductivo,
  TransferenciaEmbrionaria,
} from '../types/crianza'

/**
 * La API manda al veterinario como un solo texto ("Ana Paz") y las pantallas de cría muestran
 * `veterinario.apellido`. Va entero en `apellido`: partirlo por espacios rompería los compuestos.
 */
const veterinario = (nombre: string | null) => (nombre ? { nombre: '', apellido: nombre } : undefined)

const conNombre = (nombre: string | null) => (nombre ? { nombre } : null)

export function mapRegistro(r: Schema<'RegistroOut'>): RegistroClinicoCria {
  const { caballo_nombre, caballo_rol_reproductivo, padrillo_nombre, veterinario: vet, ...fila } = r
  return {
    ...fila,
    veterinario_id: fila.veterinario_id ?? '',
    updated_at: fila.created_at,
    caballo: caballo_nombre
      ? { nombre: caballo_nombre, rol_reproductivo: caballo_rol_reproductivo as RolReproductivo }
      : undefined,
    veterinario: veterinario(vet),
    padrillo: conNombre(padrillo_nombre),
  }
}

export function mapRecordatorio(r: Schema<'RecordatorioOut'>): RecordatorioCria {
  return {
    id: r.id,
    caballo_id: r.caballo_id,
    sociedad_id: r.sociedad_id,
    tipo: r.tipo,
    fecha_vto: r.fecha_vto,
    fecha_original: r.fecha_original,
    estado: r.estado as EstadoRecordatorio,
    veterinario_id: r.veterinario_id,
    notas: r.notas,
    auto_generado: r.auto_generado,
    origen_registro_id: r.origen_registro_id,
    flushing_id: r.flushing_id,
    cancel_motivo: r.cancel_motivo,
    // La API no expone las fechas de fila del recordatorio y ninguna pantalla las muestra.
    created_at: '',
    updated_at: '',
    caballo: r.caballo_nombre
      ? { nombre: r.caballo_nombre, rol_reproductivo: r.caballo_rol_reproductivo as RolReproductivo }
      : undefined,
    veterinario: veterinario(r.veterinario) ?? null,
  }
}

export function mapFlushing(f: Schema<'FlushingOut'>): Flushing {
  const { caballo_nombre, padrillo_nombre, veterinario: vet, ...fila } = f
  return {
    ...fila,
    veterinario_id: fila.veterinario_id ?? '',
    updated_at: fila.created_at,
    caballo: conNombre(caballo_nombre) ?? undefined,
    padrillo: conNombre(padrillo_nombre),
    veterinario: veterinario(vet),
  }
}

export function mapEmbrion(e: Schema<'EmbrionOut'>): Embrion {
  return {
    id: e.id,
    flushing_id: e.flushing_id,
    creado_por: e.creado_por,
    caballo_donante_id: e.caballo_donante_id,
    sociedad_id: e.sociedad_id,
    padrillo_id: e.padrillo_id,
    estadio: e.estadio,
    grado: e.grado as Embrion['grado'],
    tamanio: e.tamanio,
    zona_pelucida: e.zona_pelucida,
    estado: e.estado as EstadoEmbrion,
    fecha_extraccion: e.fecha_extraccion,
    lugar_almacenamiento: e.lugar_almacenamiento,
    notas: e.notas,
    created_at: e.created_at,
    updated_at: e.created_at,
    donante: conNombre(e.donante_nombre) ?? undefined,
    padrillo: conNombre(e.padrillo_nombre),
  }
}

export function mapEmbrionConSeguimiento(e: Schema<'EmbrionOut'>): EmbrionConSeguimiento {
  return {
    ...mapEmbrion(e),
    flushing: e.flushing_id ? { veterinario_id: e.flushing_veterinario_id } : null,
    cria_transferencia: (e.transferencias ?? []).map((t) => ({
      fecha: t.fecha,
      caballo_receptora_id: t.caballo_receptora_id,
      clasificacion: t.clasificacion as TransferenciaEmbrionaria['clasificacion'],
      receptora: t.receptora_nombre
        ? { nombre: t.receptora_nombre, pelaje: conNombre(t.receptora_pelaje) }
        : null,
      cria_ecografia: t.ecografias.map((x) => ({ ...x, resultado: x.resultado as ResultadoEcografia })),
    })),
  }
}

export function mapTransferencia(t: Schema<'TransferenciaOut'>): TransferenciaEmbrionaria {
  const { receptora_nombre, receptora_prenada, donante_nombre, padrillo_nombre, veterinario: vet, ...fila } = t
  return {
    ...fila,
    veterinario_id: fila.veterinario_id ?? '',
    clasificacion: fila.clasificacion as TransferenciaEmbrionaria['clasificacion'],
    updated_at: fila.created_at,
    receptora: receptora_nombre ? { nombre: receptora_nombre, prenada: receptora_prenada } : undefined,
    donante: conNombre(donante_nombre) ?? undefined,
    padrillo: conNombre(padrillo_nombre),
    veterinario: veterinario(vet),
  }
}

export function mapEcografia(e: Schema<'EcografiaOut'>): Ecografia {
  const { receptora_nombre, receptora_prenada, veterinario: vet, ...fila } = e
  return {
    ...fila,
    veterinario_id: fila.veterinario_id ?? '',
    resultado: fila.resultado as ResultadoEcografia,
    updated_at: fila.created_at,
    // `prenada` no está en el tipo pero el embed de Supabase también la trae.
    receptora: receptora_nombre
      ? ({ nombre: receptora_nombre, prenada: receptora_prenada } as Ecografia['receptora'])
      : undefined,
    veterinario: veterinario(vet),
  }
}

export function mapPadrilloPreferido(p: Schema<'PadrilloPreferidoOut'>): PadrilloPreferido {
  const { padrillo_nombre, ...fila } = p
  return { ...fila, padrillo: conNombre(padrillo_nombre) }
}
