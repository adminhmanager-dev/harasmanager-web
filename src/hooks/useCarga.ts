import { useCallback, useEffect, useState } from 'react'

interface Resultado<T> { clave: string; datos?: T; error?: unknown }

export interface Carga<T> {
  /** Mientras se vuelve a pedir quedan los anteriores: la pantalla no salta. */
  datos: T | undefined
  error: unknown
  cargando: boolean
  recargar: () => void
}

/**
 * Pide datos cada vez que cambia `clave` y descarta las respuestas que llegan tarde.
 * `clave` tiene que identificar todo lo que usa `cargar`; con `null` no pide nada.
 */
export function useCarga<T>(clave: string | null, cargar: () => Promise<T>): Carga<T> {
  const [intento, setIntento] = useState(0)
  const [res, setRes] = useState<Resultado<T>>({ clave: '' })
  const actual = clave === null ? null : `${intento}|${clave}`

  useEffect(() => {
    if (actual === null) return
    let vigente = true
    cargar().then(
      (datos) => { if (vigente) setRes({ clave: actual, datos }) },
      (error: unknown) => { if (vigente) setRes({ clave: actual, error }) },
    )
    return () => { vigente = false }
  }, [actual]) // eslint-disable-line react-hooks/exhaustive-deps -- `clave` resume lo que usa `cargar`

  const recargar = useCallback(() => setIntento((n) => n + 1), [])
  const cargando = actual !== null && res.clave !== actual
  return { datos: res.datos, error: cargando ? undefined : res.error, cargando, recargar }
}
