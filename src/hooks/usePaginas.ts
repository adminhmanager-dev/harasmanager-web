import { useEffect, useState } from 'react'
import type { Pagina } from '../services/auditoriaService'

interface Estado<T> { clave: string; items: T[]; siguiente: string | null; error?: unknown; cargandoMas: boolean }

/** Listado con paginación por cursor: la primera página al cambiar `clave`, el resto con `cargarMas`. */
export function usePaginas<T>(clave: string, pedir: (cursor: string | null) => Promise<Pagina<T>>) {
  const [intento, setIntento] = useState(0)
  const [estado, setEstado] = useState<Estado<T>>({ clave: '', items: [], siguiente: null, cargandoMas: false })
  const actual = `${intento}|${clave}`

  useEffect(() => {
    let vigente = true
    pedir(null).then(
      (p) => { if (vigente) setEstado({ clave: actual, items: p.items, siguiente: p.siguiente, cargandoMas: false }) },
      (error: unknown) => { if (vigente) setEstado({ clave: actual, items: [], siguiente: null, error, cargandoMas: false }) },
    )
    return () => { vigente = false }
  }, [actual]) // eslint-disable-line react-hooks/exhaustive-deps -- `clave` resume lo que usa `pedir`

  async function cargarMas() {
    if (!estado.siguiente || estado.cargandoMas) return
    setEstado((e) => ({ ...e, cargandoMas: true, error: undefined }))
    try {
      const p = await pedir(estado.siguiente)
      // Si mientras tanto cambiaron los filtros, esta página ya no va.
      setEstado((e) => e.clave !== actual ? e : { ...e, items: [...e.items, ...p.items], siguiente: p.siguiente, cargandoMas: false })
    } catch (error) {
      setEstado((e) => e.clave !== actual ? e : { ...e, error, cargandoMas: false })
    }
  }

  const cargando = estado.clave !== actual
  return {
    items: estado.items,
    hayMas: !cargando && estado.siguiente !== null,
    cargando,
    cargandoMas: estado.cargandoMas,
    error: cargando ? undefined : estado.error,
    cargarMas,
    recargar: () => setIntento((n) => n + 1),
  }
}
