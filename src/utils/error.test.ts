import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import { MENSAJES, codigoSoporte, destinoError, esLimiteCaballosVet, esLimiteMembresiaVet, mensajeError, mostrarErrorApi } from './error'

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

describe('mensajeError: mensajes claros para el usuario', () => {
  it.each([
    ['función inexistente (PostgREST)', supa('PGRST202', 'Could not find the function public.get_sociedades_activas without parameters in the schema cache'), MENSAJES.noDisponible],
    ['función inexistente (Postgres)', supa('42883', 'function public.x() does not exist'), MENSAJES.noDisponible],
    ['tabla inexistente', supa('42P01', 'relation "marca" does not exist'), MENSAJES.noDisponible],
    ['sin permiso (RLS)', supa('42501', 'permission denied for table caballo'), MENSAJES.permiso],
    ['fila no encontrada', supa('PGRST116', 'JSON object requested, multiple (or no) rows returned'), MENSAJES.noEncontrado],
    ['duplicado', supa('23505', 'duplicate key value violates unique constraint "x_key"'), MENSAJES.duplicado],
    ['FK', supa('23503', 'update or delete on table "caballo" violates foreign key constraint'), MENSAJES.enUso],
    ['timeout', supa('57014', 'canceling statement due to statement timeout'), MENSAJES.demora],
    ['red', new TypeError('Failed to fetch'), MENSAJES.red],
    ['API 500', new ApiError(500, 'internal_error', 'Internal Server Error'), MENSAJES.servidor],
    ['API 401', new ApiError(401, 'unauthorized', 'Signature has expired'), MENSAJES.sesion],
    ['validación de FastAPI', new ApiError(422, 'http_error', '[{"loc":["body","nombre"]}]'), MENSAJES.validacion],
  ])('%s', (_nombre, error, esperado) => {
    expect(mensajeError(error)).toBe(esperado)
  })

  it('un código técnico desconocido usa el fallback, nunca el texto técnico', () => {
    expect(mensajeError(supa('XX000', 'internal error at pg_foo.c:123'), 'No se pudo guardar.')).toBe('No se pudo guardar.')
    expect(mensajeError(supa('PGRST999', 'algo raro'), 'No se pudo guardar.')).toBe('No se pudo guardar.')
  })

  it('los errores de negocio se muestran tal cual', () => {
    expect(mensajeError(supa('P0001', 'La yegua no está apta'))).toBe('La yegua no está apta')
    expect(mensajeError(supa('HM001', 'Llegaste al límite de 5 caballos'))).toBe('Llegaste al límite de 5 caballos')
    expect(mensajeError(new ApiError(422, 'business_rule', 'La receptora ya tiene un embrión'))).toBe('La receptora ya tiene un embrión')
    expect(mensajeError(new ApiError(404, 'not_found', 'Caballo no encontrado'))).toBe('Caballo no encontrado')
    expect(mensajeError(new Error('Elegí al menos un caballo'))).toBe('Elegí al menos un caballo')
  })
})

describe('código de soporte (WEB-060)', () => {
  const id = '0a1b2c3d4e5f60718293a4b5c6d7e8f9'

  it('el toast de un error de la API lleva el id de la respuesta', () => {
    const toast = vi.fn()
    mostrarErrorApi(new ApiError(409, 'conflict', 'Ya existe', id), toast)
    expect(toast).toHaveBeenCalledWith('error', 'Ya existe', id)
  })

  it('no hay código por el camino Supabase ni si falló la red', () => {
    expect(codigoSoporte(supa('42501', 'permission denied'))).toBeUndefined()
    expect(codigoSoporte(new TypeError('Failed to fetch'))).toBeUndefined()
    expect(codigoSoporte(new ApiError(500, 'internal', 'x'))).toBeUndefined()
    expect(codigoSoporte(null)).toBeUndefined()
  })
})
