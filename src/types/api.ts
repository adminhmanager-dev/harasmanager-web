/**
 * Helpers para leer los tipos de la API desde `api.generated.ts` (WEB-003).
 *
 * Las rutas se escriben SIN el prefijo `/api/v1`, igual que en `api.get('/me')`:
 *
 *   type Me = Api<'GET', '/me'>                          // cuerpo de la respuesta 200/201
 *   type Alta = ApiBody<'POST', '/cria/transferencias'>  // cuerpo del request
 *   type Raza = Schema<'CatRazaOut'>                      // un schema por nombre
 *
 * `api.generated.ts` no se edita a mano: se regenera con `make gen-api`.
 */
import type { components, paths } from './api.generated'

export type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

type Prefijo = '/api/v1'

/** Rutas de la API tal como se pasan al cliente (sin `/api/v1`). */
export type RutaApi = {
  [K in keyof paths]: K extends `${Prefijo}${infer R}` ? R : never
}[keyof paths]

type Operacion<M extends Metodo, R extends RutaApi> = paths[`${Prefijo}${R}`][Lowercase<M>]

type JsonDe<T> = T extends { content: { 'application/json': infer J } } ? J : never

type RespuestaOk<Res> = Res extends { 200: infer O }
  ? O
  : Res extends { 201: infer O }
    ? O
    : Res extends { 204: unknown }
      ? { content: { 'application/json': undefined } }
      : never

/** Cuerpo de la respuesta exitosa (200, 201 o `undefined` si es 204). */
export type Api<M extends Metodo, R extends RutaApi> =
  Operacion<M, R> extends { responses: infer Res } ? JsonDe<RespuestaOk<Res>> : never

/** Cuerpo JSON del request. */
export type ApiBody<M extends Metodo, R extends RutaApi> =
  Operacion<M, R> extends { requestBody?: infer B } ? JsonDe<NonNullable<B>> : never

/** Query params del request. */
export type ApiQuery<M extends Metodo, R extends RutaApi> =
  Operacion<M, R> extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never

/** Un schema de la API por nombre (`components.schemas`). */
export type Schema<N extends keyof components['schemas']> = components['schemas'][N]
