import { describe, expect, it } from 'vitest'
import { _internals, usaApi } from './api'

describe('usaApi', () => {
  it('sin VITE_API_URL todo va por Supabase', () => {
    expect(usaApi('caballos', { baseUrl: undefined, dominios: new Set(['caballos']) })).toBe(false)
  })

  it('con URL pero sin el dominio en la lista, va por Supabase', () => {
    expect(usaApi('caballos', { baseUrl: 'http://api', dominios: new Set(['cria']) })).toBe(false)
  })

  it('con URL y el dominio listado, va por la API', () => {
    expect(usaApi('cria', { baseUrl: 'http://api', dominios: new Set(['cria']) })).toBe(true)
  })

  it('el comodín * prende todos los dominios', () => {
    expect(usaApi('torneos', { baseUrl: 'http://api', dominios: new Set(['*']) })).toBe(true)
  })
})

describe('leerDominios', () => {
  it('tolera espacios, vacíos y comas de más', () => {
    expect([..._internals.leerDominios(' caballos, cria ,,')]).toEqual(['caballos', 'cria'])
    expect(_internals.leerDominios(undefined).size).toBe(0)
  })
})
