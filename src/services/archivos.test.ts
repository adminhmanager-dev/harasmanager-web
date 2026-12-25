// WEB-031: foto, fichas históricas e imágenes de consulta por los dos caminos (flag `archivos`).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = await vi.hoisted(async () => (await import('../test/mockServicios')).crearMocks())
vi.mock('../lib/api', () => h.modApi)
vi.mock('../lib/supabase', () => h.modSupabase)

import { resolveImagenConsultaUrl } from '../utils/storage'
import { fichaHistoricaService, type FichaHistorica } from './fichaHistoricaService'
import { fotoService } from './fotoService'
import { historialService } from './historialService'

const red = vi.fn<typeof fetch>()
const abrir = vi.fn()
const guardado = new Map<string, string>()
const jpg = new File(['x'], 'foto.JPG', { type: 'image/jpeg' })
const ficha: FichaHistorica = {
  id: 'i', path: 's/c1/1700000000000.html', caballo_id: 'c1', caballo_nombre: 'c1', sociedad_id: 's', fecha: '',
}
const pedidos = () => h.post.mock.calls.map(([ruta, cuerpo]) => [ruta, cuerpo.bucket, cuerpo.path, cuerpo.operacion])

beforeEach(() => {
  h.reiniciar()
  guardado.clear()
  red.mockReset().mockResolvedValue(new Response())
  abrir.mockReset()
  vi.stubGlobal('fetch', red)
  vi.stubGlobal('window', { open: abrir })
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => guardado.get(k) ?? null,
    setItem: (k: string, v: string) => guardado.set(k, v),
    removeItem: (k: string) => guardado.delete(k),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('flag prendido', () => {
  beforeEach(() => {
    h.prender('archivos')
    h.post.mockImplementation(async (_ruta: string, { operacion }: { operacion: string }) => ({
      url: operacion === 'borrar' ? null : `https://firmada/${operacion}`, vence_en_segundos: 3600,
    }))
  })
  afterEach(() => h.sinSupabase())

  it('foto: sin versión guardada no pide nada; subir, ver y borrar', async () => {
    expect(await fotoService.getUrl('c1')).toBe('')
    expect(h.post).not.toHaveBeenCalled()

    expect(await fotoService.subir('c1', jpg)).toBe('https://firmada/leer')
    expect(red).toHaveBeenCalledWith('https://firmada/subir', {
      method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: jpg,
    })
    await fotoService.eliminar('c1')
    expect(await fotoService.getUrl('c1')).toBe('')
    expect(pedidos()).toEqual([
      ['/archivos/signed-url', 'caballos', 'c1', 'subir'],
      ['/archivos/signed-url', 'caballos', 'c1', 'leer'],
      ['/archivos/signed-url', 'caballos', 'c1', 'borrar'],
    ])
  })

  it('foto: si la subida falla no queda como subida', async () => {
    red.mockResolvedValue(new Response(null, { status: 400 }))
    await expect(fotoService.subir('c1', jpg)).rejects.toThrow('No se pudo subir')
    expect(await fotoService.getUrl('c1')).toBe('')
  })

  it('imagen de consulta: devuelve el path y la extensión siempre es válida', async () => {
    expect(await historialService.subirImagenConsulta('c1', jpg)).toMatch(/^consultas\/c1\/\d+\.JPG$/)
    const sinExtension = new File(['x'], 'captura de pantalla', { type: 'image/png' })
    expect(await historialService.subirImagenConsulta('c1', sinExtension)).toMatch(/\/\d+\.png$/)
  })

  it('imagen de consulta: acepta paths y URLs públicas viejas; si falla, vacío', async () => {
    const vieja = 'https://x.supabase.co/storage/v1/object/public/caballos/consultas/c1/1.jpg'
    expect(await resolveImagenConsultaUrl(vieja)).toBe('https://firmada/leer')
    expect(pedidos()).toEqual([['/archivos/signed-url', 'caballos', 'consultas/c1/1.jpg', 'leer']])
    h.post.mockResolvedValueOnce({ url: null, vence_en_segundos: null })
    expect(await resolveImagenConsultaUrl('consultas/c1/2.jpg')).toBe('')
    h.post.mockRejectedValueOnce(new Error('403'))
    expect(await resolveImagenConsultaUrl('consultas/c1/3.jpg')).toBe('')
    expect(await resolveImagenConsultaUrl(null)).toBe('')
  })

  it('fichas: guardar, listar, abrir y eliminar', async () => {
    await fichaHistoricaService.guardar({ caballoId: 'c1', sociedadId: 's', html: '<p>' })
    expect(pedidos()[0].slice(1)).toEqual(['fichas-historicas', expect.stringMatching(/^s\/c1\/\d+\.html$/), 'subir'])
    expect(red.mock.calls[0][1]?.headers).toEqual({
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'max-age=31536000',
    })

    h.get.mockResolvedValue([{ path: ficha.path, caballo_id: 'c1', fecha: '2026-12-01T00:00:00Z' }])
    expect(await fichaHistoricaService.listar('s')).toEqual([
      { ...ficha, id: ficha.path, fecha: '2026-12-01T00:00:00Z' },
    ])
    expect(h.get).toHaveBeenCalledWith('/sociedades/s/fichas-historicas')

    await fichaHistoricaService.abrir(ficha)
    expect(abrir).toHaveBeenCalledWith('https://firmada/leer', '_blank')
    await fichaHistoricaService.eliminar(ficha)
    expect(pedidos().at(-1)).toEqual(['/archivos/signed-url', 'fichas-historicas', ficha.path, 'borrar'])
  })
})

describe('flag apagado: Supabase Storage como siempre', () => {
  beforeEach(() => {
    h.prender()
    h.bucket.upload.mockResolvedValue({ error: null })
    h.bucket.remove.mockResolvedValue({ error: null })
    h.bucket.createSignedUrl.mockResolvedValue({ data: { signedUrl: 'https://supabase/x' }, error: null })
  })
  afterEach(() => {
    h.sinApi()
    expect(red).not.toHaveBeenCalled()
  })

  it('foto', async () => {
    expect(await fotoService.subir('c1', jpg)).toBe('https://supabase/x')
    expect(h.bucket.upload).toHaveBeenCalledWith('c1', jpg, { contentType: 'image/jpeg' })
    await fotoService.eliminar('c1')
    expect(h.bucket.remove).toHaveBeenLastCalledWith(['c1'])
  })

  it('imágenes de consulta', async () => {
    const path = await historialService.subirImagenConsulta('c1', jpg)
    expect(h.bucket.upload).toHaveBeenCalledWith(path, jpg, { upsert: true })
    expect(await resolveImagenConsultaUrl(path)).toBe('https://supabase/x')
    expect(h.bucket.createSignedUrl).toHaveBeenCalledWith(path, 3600)
  })

  it('fichas', async () => {
    h.bucket.list
      .mockResolvedValueOnce({ data: [{ name: 'c1' }], error: null })
      .mockResolvedValueOnce({ data: [{ id: 'i', name: '1700000000000.html' }], error: null })
    expect(await fichaHistoricaService.listar('s')).toEqual([{ ...ficha, fecha: '2023-11-14T22:13:20.000Z' }])
    await fichaHistoricaService.guardar({ caballoId: 'c1', sociedadId: 's', html: '<p>' })
    expect(h.storageFrom).toHaveBeenLastCalledWith('fichas-historicas')
    await fichaHistoricaService.abrir(ficha)
    expect(abrir).toHaveBeenCalledWith('https://supabase/x', '_blank')
    await fichaHistoricaService.eliminar(ficha)
    expect(h.bucket.remove).toHaveBeenCalledWith([ficha.path])
  })
})
