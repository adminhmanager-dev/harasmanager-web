import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import { destinoError, esLimiteCaballosVet, esLimiteMembresiaVet, mensajeError, mostrarErrorApi } from './error'

// Forma de los errores de supabase-js/PostgREST: objetos planos con message y code.
const supa = (code: string, message: string) => ({ code, message, details: null, hint: null })

describe('destinoError: mismo criterio para la API y para Supabase', () => {
  it.each([
    ['ApiError 401', new ApiError(401, 'unauthorized', 'Token vencido'), 'sesion'],
    ['Supabase JWT vencido', supa('PGRST301', 'JWT expired'), 'sesion'],
    ['ApiError 422 business_rule', new ApiError(422, 'business_rule', 'La yegua no está apta'), 'formulario'],
    ['ApiError 422 de validación', new ApiError(422, 'http_error', '[{"loc":["body"]}]'), 'formulario'],
    ['Supabase RAISE EXCEPTION', supa('P0001', 'La yegua no está apta'), 'formulario'],
    ['Supabase SQLSTATE propio', supa('HM001', 'Límite del plan'), 'formulario'],
    ['ApiError 403', new ApiError(403, 'forbidden', 'Sin permiso'), 'toast'],
    ['ApiError 404', new ApiError(404, 'not_found', 'No existe'), 'toast'],
    ['Supabase RLS', supa('42501', 'permission denied'), 'toast'],
    ['Error de red', new TypeError('Failed to fetch'), 'toast'],
  ])('%s → %s', (_nombre, error, destino) => {
    expect(destinoError(error)).toBe(destino)
  })
})

describe('mostrarErrorApi', () => {
  it('403/404: toast con el detail de la API', () => {
    const toast = vi.fn()
    const r = mostrarErrorApi(new ApiError(404, 'not_found', 'Caballo no encontrado'), toast)
    expect(toast).toHaveBeenCalledWith('error', 'Caballo no encontrado')
    expect(r).toEqual({ mensaje: 'Caballo no encontrado', destino: 'toast' })
  })

  it('regla de negocio: no hay toast, devuelve el detail para el formulario', () => {
    const toast = vi.fn()
    const api = mostrarErrorApi(new ApiError(422, 'business_rule', 'La receptora ya tiene un embrión'), toast)
    const rpc = mostrarErrorApi(supa('P0001', 'La receptora ya tiene un embrión'), toast)
    expect(toast).not.toHaveBeenCalled()
    expect(api).toEqual(rpc)
    expect(api).toEqual({ mensaje: 'La receptora ya tiene un embrión', destino: 'formulario' })
  })

  it('401: ni toast ni mensaje técnico', () => {
    const toast = vi.fn()
    const r = mostrarErrorApi(new ApiError(401, 'unauthorized', 'Signature has expired'), toast)
    expect(toast).not.toHaveBeenCalled()
    expect(r.destino).toBe('sesion')
    expect(r.mensaje).not.toContain('Signature')
  })

  it('usa el fallback si el error no trae texto', () => {
    const toast = vi.fn()
    mostrarErrorApi({}, toast, 'No se pudo guardar.')
    expect(toast).toHaveBeenCalledWith('error', 'No se pudo guardar.')
  })
})

describe('compatibilidad', () => {
  it('mensajeError lee el detail de ApiError', () => {
    expect(mensajeError(new ApiError(409, 'conflict', 'Ya existe'))).toBe('Ya existe')
  })

  it('los topes del vet se reconocen por el code de la API y por el SQLSTATE de la RPC', () => {
    expect(esLimiteCaballosVet(new ApiError(422, 'vet_limite_gratuito', 'x'))).toBe(true)
    expect(esLimiteCaballosVet(supa('HM001', 'x'))).toBe(true)
    expect(esLimiteMembresiaVet(new ApiError(422, 'vet_limite_membresia', 'x'))).toBe(true)
    expect(esLimiteMembresiaVet(supa('HM002', 'x'))).toBe(true)
    expect(esLimiteCaballosVet(new ApiError(422, 'business_rule', 'x'))).toBe(false)
  })
})
