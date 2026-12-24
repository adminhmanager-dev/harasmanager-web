import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import CodigoSoporte from './CodigoSoporte'

it('muestra los 8 primeros caracteres y ofrece copiar el id completo', () => {
  const id = '0a1b2c3d4e5f60718293a4b5c6d7e8f9'
  const html = renderToStaticMarkup(createElement(CodigoSoporte, { codigo: id }))
  expect(html).toContain('Código de soporte: 0a1b2c3d<')
  expect(html).toContain(`title="${id}"`)
  expect(html).toContain('aria-label="Copiar código de soporte"')
})
