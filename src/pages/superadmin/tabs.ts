// Pestañas del panel. Las de `SOLO_API` no tienen camino Supabase: aparecen con el flag `superadmin`.
const BASE = ['empresas', 'usuarios', 'veterinarios', 'actividad', 'leads'] as const
export const SOLO_API = ['metricas', 'auditoria', 'seguridad'] as const

export type Tab = (typeof BASE)[number] | (typeof SOLO_API)[number]

export function leerTab(params: URLSearchParams, conApi: boolean): Tab {
  const visibles: readonly Tab[] = conApi ? [...BASE, ...SOLO_API] : BASE
  return visibles.find((t) => t === params.get('tab')) ?? 'empresas'
}
