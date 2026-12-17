// Tests de tipos: si los helpers dejan de resolver contra `api.generated.ts`, falla `tsc`.
import { describe, expectTypeOf, it } from 'vitest'
import type { Api, ApiBody, RutaApi, Schema } from './api'

describe('helpers de tipos de la API', () => {
  it('Api<GET, /me> es el schema UsuarioOut', () => {
    expectTypeOf<Api<'GET', '/me'>>().toEqualTypeOf<Schema<'UsuarioOut'>>()
  })

  it('Api toma la respuesta 201 de un POST y ApiBody su request', () => {
    expectTypeOf<Api<'POST', '/cria/transferencias'>>().toEqualTypeOf<Schema<'TransferenciaCreadaOut'>>()
    expectTypeOf<ApiBody<'POST', '/cria/transferencias'>>().toEqualTypeOf<Schema<'TransferenciaIn'>>()
  })

  it('las listas se tipan como arrays', () => {
    expectTypeOf<Api<'GET', '/catalogos/razas'>>().toEqualTypeOf<Schema<'ItemCatalogoOut'>[]>()
  })

  it('un 204 devuelve undefined', () => {
    expectTypeOf<Api<'DELETE', '/campos/{campo_id}'>>().toEqualTypeOf<undefined>()
  })

  it('las rutas no llevan el prefijo /api/v1', () => {
    expectTypeOf<'/me'>().toExtend<RutaApi>()
    expectTypeOf<'/api/v1/me'>().not.toExtend<RutaApi>()
  })
})
