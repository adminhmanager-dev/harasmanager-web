// WEB-063
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = await vi.hoisted(async () => (await import('../../../test/mockServicios')).crearMocks())
vi.mock('../../../lib/api', () => h.modApi)
vi.mock('../../../lib/supabase', () => h.modSupabase)

import { seguridadService, type Salud } from '../../../services/seguridadService'
import { ListaEventos } from '../SeguridadTab'
import { BannerCriticoVista } from './BannerCritico'
import { eventosSobreUmbral, leerFiltros, type Evento } from './modelo'
import SaludVista from './SaludVista'
import { ResultadoVerificacion } from './VerificarRango'

const ID = '0123456789abcdef0123456789abcdef'
let n = 0
const evento = (d: Partial<Evento> = {}, minuto = 0): Evento => ({
  id: `e${n++}`, created_at: new Date(Date.UTC(2026, 11, 20, 12, minuto)).toISOString(), tipo: 'acceso_denegado', severidad: 'media',
  usuario_id: 'u1', usuario_email: null, sociedad_id: null, request_id: ID, metodo: 'GET', ruta: '/caballos/{caballo_id}',
  status: 403, ip_prefijo: null, repeticiones: 1, detalle: {}, ...d,
})
const html = (nodo: React.ReactNode) => renderToStaticMarkup(<MemoryRouter>{nodo}</MemoryRouter>)
const nada = { cargando: false, cargandoMas: false, hayMas: false, error: undefined, cargarMas: () => {}, recargar: () => {} }

beforeEach(() => h.reiniciar())

describe('umbrales', () => {
  it('20 rechazos del mismo usuario en 10 minutos, sumando repeticiones y los dos tipos', () => {
    const a = evento({ repeticiones: 12 }, 0)
    const b = evento({ tipo: 'fuera_de_sociedad', repeticiones: 8 }, 10)
    const otro = evento({ usuario_id: 'u2', repeticiones: 19 }, 5)
    expect([...eventosSobreUmbral([b, otro, a]).keys()].sort()).toEqual([a.id, b.id].sort())
  })
  it('repartidos en más de 10 minutos no cuentan', () => {
    expect(eventosSobreUmbral([evento({ repeticiones: 12 }, 0), evento({ repeticiones: 8 }, 11)]).size).toBe(0)
  })
  it('50 tokens inválidos de la misma red', () => {
    const t = (repeticiones: number, ip_prefijo: string) => evento({ tipo: 'token_invalido', usuario_id: null, ip_prefijo, repeticiones })
    expect(eventosSobreUmbral([t(49, '10.0.0.0/24')]).size).toBe(0)
    expect(eventosSobreUmbral([t(30, '10.0.0.0/24'), t(20, '10.0.0.0/24')]).size).toBe(2)
    expect(eventosSobreUmbral([t(30, '10.0.0.0/24'), t(20, '10.0.1.0/24')]).size).toBe(0)
  })
  it('un crítico o un desborde alcanzan solos', () => {
    expect(eventosSobreUmbral([evento({ severidad: 'critica', tipo: 'auditoria_alterada' })]).size).toBe(1)
    expect(eventosSobreUmbral([evento({ tipo: 'rate_limit', usuario_id: null, ip_prefijo: '<desbordado>' })]).size).toBe(1)
  })
})

describe('banner de críticos', () => {
  it('con una auditoría alterada, avisa y lleva a la lista', () => {
    const r = html(<BannerCriticoVista eventos={[evento({ tipo: 'auditoria_alterada', severidad: 'critica' })]} hayMas={false} />)
    expect(r).toContain('1 evento crítico')
    expect(r).toContain('Auditoría alterada')
    expect(r).toContain('tab=seguridad&amp;severidad=critica')
  })
  it('sin críticos no aparece; si falla la consulta, lo dice', () => {
    expect(html(<BannerCriticoVista eventos={[]} hayMas={false} />)).toBe('')
    expect(html(<BannerCriticoVista eventos={[]} hayMas={false} error={new Error('x')} />)).toContain('No se pudo comprobar')
  })
})

describe('lista de eventos', () => {
  it('cada evento enlaza a su traza', () => {
    expect(html(<ListaEventos {...nada} items={[evento()]} />)).toContain(`href="/superadmin/trazas/${ID}"`)
    expect(html(<ListaEventos {...nada} items={[evento({ request_id: null })]} />)).not.toContain('/trazas/')
  })
  it('cargando, vacío, error y más páginas', () => {
    expect(html(<ListaEventos {...nada} items={[]} cargando />)).toContain('Cargando')
    expect(html(<ListaEventos {...nada} items={[]} />)).toContain('No hay eventos')
    const conError = html(<ListaEventos {...nada} items={[evento()]} error={new Error('Se cayó')} />)
    expect(conError).toContain('Se cayó')
    expect(conError).toContain('Traza') // lo ya cargado no se pierde
    expect(html(<ListaEventos {...nada} items={[evento()]} hayMas />)).toContain('Cargar más')
  })
  it('filtros desde la URL', () => {
    expect(leerFiltros(new URLSearchParams('tab=seguridad&severidad=critica'), '2026-12-24')).toEqual({
      severidad: 'critica', desde: '2026-12-18', hasta: '2026-12-24',
    })
  })
})

describe('salud', () => {
  const salud: Salud = {
    ok: true, triggers_faltantes: [], cobertura_auditoria: 100, version: 'abc', revision_alembic: '0003',
    jobs: [
      { job: 'sellar_auditoria', ultima_corrida: '2026-12-20T12:00:00Z', duracion_ms: 1500, estado: 'ok', filas_afectadas: 1, fallidas_7d: 0 },
      { job: 'metricas_diarias', ultima_corrida: null, duracion_ms: null, estado: null, filas_afectadas: null, fallidas_7d: 0 },
    ],
    sello: { ultimo_dia: '2026-12-19', al_dia: true, ultima_verificacion: '2026-12-20T12:00:00Z', dias_con_problemas: 0 },
    ultima_hora: { requests: 200, tasa_5xx: 1.5, p95_ms: 250, p95_fuera_de_escala: false },
  }
  it('jobs, sello, errores y p95', () => {
    const r = html(<SaludVista salud={salud} />)
    for (const t of ['1,5%', '≤ 250 ms', '1,5 s', 'nunca corrió', 'Sin problemas']) expect(r).toContain(t)
  })
  it('lo que falta o falla se ve', () => {
    const r = html(<SaludVista salud={{
      ...salud, triggers_faltantes: ['caballo.trg'], cobertura_auditoria: 98,
      sello: { ultimo_dia: null, al_dia: false, ultima_verificacion: null, dias_con_problemas: null },
      ultima_hora: { requests: 0, tasa_5xx: null, p95_ms: null, p95_fuera_de_escala: true },
    }} />)
    for (const t of ['caballo.trg', 'Nunca se verificó', 'atrasado', 'Sin pedidos', '&gt; 10 s']) expect(r).toContain(t)
  })
  it('resultado de verificar un rango', async () => {
    h.post.mockResolvedValue([])
    await seguridadService.verificar('2026-12-01', '2026-12-02')
    expect(h.post).toHaveBeenCalledWith('/superadmin/auditoria/verificar', { desde: '2026-12-01', hasta: '2026-12-02' })
    const dia = (dia: string, estado: 'ok' | 'alterado') => ({ dia, estado, tardias: 0 })
    expect(html(<ResultadoVerificacion dias={[dia('2026-12-01', 'ok')]} />)).toContain('todos coinciden')
    expect(html(<ResultadoVerificacion dias={[dia('2026-12-01', 'ok'), dia('2026-12-02', 'alterado')]} />)).toContain('ALTERADO')
  })
})
