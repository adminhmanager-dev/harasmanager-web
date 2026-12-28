import { expect, it } from 'vitest'
import { posicionPanel } from './posicionPanel'

it('con lugar, se alinea con el botón', () => {
  expect(posicionPanel({ left: 220, bottom: 60 }, 1280)).toEqual({ top: 66, left: 220, width: 320 })
})

it('cerca del borde derecho, se corre para entrar entero', () => {
  expect(posicionPanel({ left: 330, bottom: 50 }, 375)).toEqual({ top: 56, left: 39, width: 320 })
})

it('en una pantalla más angosta que el panel, se achica', () => {
  expect(posicionPanel({ left: 280, bottom: 50 }, 320)).toEqual({ top: 56, left: 16, width: 288 })
})
