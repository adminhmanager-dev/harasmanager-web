# Arquitectura del front durante la migración

```
pages / components / hooks / stores        ← no saben de dónde vienen los datos
            │
            ▼
      src/services/*                       ← UN lugar por dominio decide:
            │
   ┌────────┴─────────┐
   │ usaApi(dominio)? │
   ▼                  ▼
src/lib/api.ts     src/lib/supabase.ts     ← camino nuevo / camino actual
   │                  │
   ▼                  ▼
harasmanager-api   Supabase (PostgREST, RPC, Storage, Functions)
   │
   └──── Supabase Auth emite el JWT que usan los dos caminos
```

## Flags

`VITE_API_URL` + `VITE_API_DOMINIOS` (lista separada por coma, `*` = todos). Vacíos ⇒ todo por
Supabase. Se setean por ambiente en Vercel (versionados por Terraform, WEB-041): preview con `*`
contra la API de staging; producción se prende dominio por dominio.

Dominios (`DominioApi` en `src/lib/api.ts`): `catalogos` `sociedades` `caballos` `campos` `tags`
`propietarios` `historial` `cria` `cria_transferencia` `sanidad` `torneos` `alertas` `admin`
`superadmin` `vet` `suscripcion` `legales` `archivos`.

## Contrato con la API

`make gen-api` → `src/types/api.generated.ts` (openapi-typescript). Es el único origen de tipos de
la API. La API devuelve errores como `{"detail", "code"}`; el cliente los convierte en `ApiError`.

Convenciones de la API que el front asume: rutas bajo `/api/v1`, `404` para recursos de otra
sociedad (nunca `403` por existencia), `422` con `code = business_rule` para reglas de negocio,
`401` ⇒ cerrar sesión.

## Qué se va del front al backend

| Hoy en el front | Dónde | Va a |
|---|---|---|
| Generación de recordatorios de cría (`reglasParaRegistro`) | `store/crianzaStore.ts` | API-057 |
| Recalcular estados reproductivos vencidos (`sincronizarVencidos`) | `store/crianzaStore.ts` | API-081 (job) |
| Agrupar caballos por empresa al crear planes sanitarios | `NuevoTrabajoSanitarioModal.tsx` | API-058 |
| Armar el plan de reprogramación de pendientes | `DetallePlanSanitario.tsx` | API-058 |
| Chequeo retroactivo del límite freemium al entrar | `RequireAuth` → `vetLimiteService` | API-063 + API-082 (job) |
| Carga de perfil en 3 queries (`usuario`, `membresia`, módulos) | `hooks/useAuth.ts` | `GET /me` (WEB-030) |

## Qué NO cambia

Login, reset de password, `onAuthStateChange`, rutas, componentes, estilos. Si un ticket de
migración necesita tocar un componente, algo está mal planteado: el adaptador va en el service.
