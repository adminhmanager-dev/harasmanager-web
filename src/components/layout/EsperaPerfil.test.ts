import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({ errorPerfil: null as unknown, reintentarPerfil: vi.fn(), signOut: vi.fn() }))
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => auth }))

import { ApiError } from '../../lib/api'
import EsperaPerfil from './EsperaPerfil'

const html = () => renderToStaticMarkup(createElement(EsperaPerfil))

beforeEach(() => { auth.errorPerfil = null })

it('sin error, sigue cargando', () => {
  expect(html()).toContain('aria-label="Cargando"')
})

it('con error, dice qué pasó, da el código de soporte y deja reintentar o salir', () => {
  auth.errorPerfil = new ApiError(500, 'internal_error', 'Error interno', '0a1b2c3d4e5f')
  const h = html()
  expect(h).not.toContain('Cargando')
  expect(h).toContain('Hubo un problema en el servidor')
  expect(h).toContain('Código de soporte: 0a1b2c3d<')
  expect(h).toContain('Reintentar')
  expect(h).toContain('Cerrar sesión')
})

it('un usuario inactivo ve el motivo que da la API', () => {
  auth.errorPerfil = new ApiError(403, 'forbidden', 'Usuario inactivo')
  expect(html()).toContain('Usuario inactivo')
})
