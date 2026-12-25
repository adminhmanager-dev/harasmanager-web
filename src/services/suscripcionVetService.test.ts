// WEB-032: suscripcionVetService por los dos caminos (flag `suscripcion`).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = await vi.hoisted(async () => (await import('../test/mockServicios')).crearMocks())
vi.mock('../lib/api', () => h.modApi)
vi.mock('../lib/supabase', () => h.modSupabase)

import { suscripcionVetService } from './suscripcionVetService'

const plan = { id: 'p', codigo: 'vet', nombre: 'Membresía', precio: 9500, moneda: 'ARS', frecuencia: 1, frecuencia_tipo: 'months' }
const suscripcion = {
  estado: 'activa', fecha_activacion: null, fecha_vencimiento: 'x', fecha_cancelacion: null, proveedor_pago: 'mercadopago',
}

beforeEach(() => h.reiniciar())

describe('flag prendido', () => {
  beforeEach(() => h.prender('suscripcion'))
  afterEach(() => h.sinSupabase())

  it('plan y suscripción propia', async () => {
    h.get.mockResolvedValueOnce({ plan, suscripcion }).mockResolvedValueOnce({ plan, suscripcion })
    expect(await suscripcionVetService.planVigente()).toEqual(plan)
    expect(await suscripcionVetService.miSuscripcion()).toEqual(suscripcion)
    h.get.mockResolvedValue({ plan: null, suscripcion: null })
    expect(await suscripcionVetService.planVigente()).toBeNull()
    expect(await suscripcionVetService.miSuscripcion()).toBeNull()
  })

  it('checkout y baja; el motivo del rechazo llega tal cual', async () => {
    h.post.mockResolvedValueOnce({ init_point: 'https://mp/x', preapproval_id: '1' })
    expect(await suscripcionVetService.iniciarCheckout()).toBe('https://mp/x')
    expect(h.post).toHaveBeenCalledWith('/vet/suscripcion/checkout')
    h.post.mockRejectedValueOnce(new Error('Ya tenés una membresía activa.'))
    await expect(suscripcionVetService.iniciarCheckout()).rejects.toThrow('Ya tenés una membresía activa.')
    await suscripcionVetService.cancelar()
    expect(h.del).toHaveBeenCalledWith('/vet/suscripcion')
  })
})

describe('flag apagado: tablas y Edge Functions', () => {
  beforeEach(() => h.prender())
  afterEach(() => h.sinApi())

  it('lecturas', async () => {
    h.reiniciar({ data: plan, error: null })
    expect(await suscripcionVetService.planVigente()).toEqual(plan)
    expect(h.from).toHaveBeenLastCalledWith('plan_suscripcion_vet')
    await suscripcionVetService.miSuscripcion()
    expect(h.from).toHaveBeenLastCalledWith('suscripcion_veterinario')
    expect(h.cadena.eq).toHaveBeenLastCalledWith('usuario_id', 'yo')
  })

  it('checkout, baja y mensaje de la función', async () => {
    h.invoke.mockResolvedValueOnce({ data: { init_point: 'https://mp/x' }, error: null })
    expect(await suscripcionVetService.iniciarCheckout()).toBe('https://mp/x')
    h.invoke.mockResolvedValueOnce({ data: null, error: { context: Response.json({ error: 'Ya está cancelada.' }) } })
    await expect(suscripcionVetService.cancelar()).rejects.toThrow('Ya está cancelada.')
    expect(h.invoke.mock.calls.map((c) => c[0])).toEqual(['crear-suscripcion-vet', 'cancelar-suscripcion-vet'])
  })
})
