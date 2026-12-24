// WEB-010/WEB-023: registrarTransferenciaEmbrionaria por los dos caminos, decidido por el flag.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RegistrarTransferenciaPayload } from '../types/crianza'

const h = vi.hoisted(() => ({
  usaApi: vi.fn<(dominio: string) => boolean>(),
  post: vi.fn(),
  rpc: vi.fn(),
  eq: vi.fn(),
}))

vi.mock('../lib/api', () => ({
  usaApi: h.usaApi,
  api: { post: h.post },
}))

vi.mock('../lib/supabase', () => ({
  getSupabaseClient: () => ({
    rpc: h.rpc,
    from: () => ({ select: () => ({ eq: h.eq }) }),
  }),
}))

import { crianzaService } from './crianzaService'

const payload: RegistrarTransferenciaPayload = {
  sociedad_id: 's1',
  fecha: '2026-12-17',
  caballo_receptora_id: 'rec',
  caballo_donante_id: 'don',
  embrion_id: 'emb',
  padrillo_id: null,
  flushing_id: 'flu',
  ovario_izq: ['CL'],
  ovario_der: [],
  cl_calidad: 'Bueno',
  tono_uterino: null,
  tono_cervical: null,
  clasificacion: 'Fresco',
  notas: null,
}

const ids = { registro_id: 'reg', transferencia_id: 'tr1', embrion_id: 'emb' }
const fila = { id: 'tr1', receptora: { nombre: 'Luna', prenada: false }, veterinario: { nombre: 'Ana', apellido: 'Paz' } }

describe('crianzaService.registrarTransferenciaEmbrionaria', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    h.eq.mockReturnValue({ single: async () => ({ data: fila, error: null }) })
  })

  it('flag apagado: llama a la RPC como siempre y no toca la API', async () => {
    h.usaApi.mockReturnValue(false)
    h.rpc.mockResolvedValue({ data: ids, error: null })

    const r = await crianzaService.registrarTransferenciaEmbrionaria(payload)

    expect(h.usaApi).toHaveBeenCalledWith('cria_transferencia')
    expect(h.post).not.toHaveBeenCalled()
    expect(h.rpc).toHaveBeenCalledWith('registrar_transferencia_embrionaria', {
      p_sociedad_id: 's1',
      p_fecha: '2026-12-17',
      p_caballo_receptora_id: 'rec',
      p_caballo_donante_id: 'don',
      p_embrion_id: 'emb',
      p_padrillo_id: null,
      p_flushing_id: 'flu',
      p_ovario_izq: ['CL'],
      p_ovario_der: [],
      p_cl_calidad: 'Bueno',
      p_tono_uterino: null,
      p_tono_cervical: null,
      p_clasificacion: 'Fresco',
      p_notas: null,
    })
    expect(h.eq).toHaveBeenCalledWith('id', 'tr1')
    expect(r).toEqual(fila)
  })

  it('solo `cria_transferencia`: POST /cria/transferencias con el mismo payload, sin RPC', async () => {
    h.usaApi.mockImplementation((d) => d === 'cria_transferencia')
    h.post.mockResolvedValue(ids)

    const r = await crianzaService.registrarTransferenciaEmbrionaria(payload)

    expect(h.post).toHaveBeenCalledWith('/cria/transferencias', payload)
    expect(h.rpc).not.toHaveBeenCalled()
    expect(h.eq).toHaveBeenCalledWith('id', 'tr1')
    expect(r).toEqual(fila) // mismo tipo que consume crianzaStore
  })

  it('flag prendido: el error de la API sube tal cual (ApiError) y no re-lee', async () => {
    h.usaApi.mockReturnValue(true)
    const err = Object.assign(new Error('La receptora ya tiene un embrión'), { status: 422, code: 'business_rule' })
    h.post.mockRejectedValue(err)

    await expect(crianzaService.registrarTransferenciaEmbrionaria(payload)).rejects.toBe(err)
    expect(h.eq).not.toHaveBeenCalled()
  })

  it('flag apagado: el error de la RPC sube tal cual', async () => {
    h.usaApi.mockReturnValue(false)
    const err = { code: 'P0001', message: 'Embrión no disponible' }
    h.rpc.mockResolvedValue({ data: null, error: err })

    await expect(crianzaService.registrarTransferenciaEmbrionaria(payload)).rejects.toBe(err)
  })
})
