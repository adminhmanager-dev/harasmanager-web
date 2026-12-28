# Plan de migración del front — fases y tickets

> Generado por `scripts/gen-tickets.ts` (`node scripts/gen-tickets.ts`). Para marcar un ticket
> como hecho, poner `done: true` en la lista y regenerar.

**Progreso:** 12/26 tickets. Las dependencias `API-*` viven en el repo `harasmanager-api`
(`docs/PLAN-MIGRACION.md` de ese repo tiene el plan completo del backend y los ADRs).

## Principios

- **Un service por ticket, doble camino por flag** (`usaApi(dominio)`). Los componentes no cambian.
- **El camino Supabase se borra solo en WEB-050**, dominio por dominio, tras ≥ 2 semanas estable por API.
- **Lógica de negocio que aparezca en components/stores se mueve al backend**, no se reescribe en TS.
- **Preview de Vercel** corre con `VITE_API_DOMINIOS=*` contra la API de staging: lo que se mergea ya se probó por los dos caminos.
- **Orden de dominios** = orden del repo api (catálogos → caballos → campos → cría → historial → sanidad → torneos → admin → vet/pagos).

## Secuencia con el backend

```
API-040 ──▶ WEB-010 (slice)
API-05x ──▶ WEB-02x (un dominio a la vez; el flag se prende en prod ~1 semana después de cada merge)
API-070 ──▶ WEB-031      API-085 ──▶ WEB-032      API-012/032 ──▶ WEB-030
WEB-050 (todo por API) ──▶ API-101 (movimiento de datos) ──▶ WEB-051 como smoke test
API-121 ──▶ WEB-060      API-128 ──▶ WEB-061      API-127 ──▶ WEB-062      API-124/128 ──▶ WEB-063
```

## Fase 0 — Fundaciones

Repo con Node 24 + npm, cliente API, tipos generados, CI.

| | Ticket | Título | Agente | Depende de | Est. |
|---|---|---|---|---|---|
| ✅ | [WEB-001](tickets/WEB-001-repo-con-bun-makefile-docker-y-ci.md) | Repo con bun, Makefile, Docker y CI | `dev-frontend` | — | S |
| ✅ | [WEB-002](tickets/WEB-002-cliente-api-y-feature-flags-por-dominio.md) | Cliente API y feature flags por dominio | `migrador-services` | WEB-001 | S |
| ✅ | [WEB-003](tickets/WEB-003-tipos-generados-desde-openapi-json.md) | Tipos generados desde openapi.json | `migrador-services` | WEB-002, API-012 | S |
| ✅ | [WEB-004](tickets/WEB-004-manejo-global-de-apierror-y-sesion.md) | Manejo global de ApiError y sesión | `dev-frontend` | WEB-002 | S |

## Fase 1 — Slice vertical

La transferencia embrionaria va por la API con flag, sin tocar componentes.

| | Ticket | Título | Agente | Depende de | Est. |
|---|---|---|---|---|---|
| 🟡 | [WEB-010](tickets/WEB-010-slice-registrar-transferencia-embrionaria-por-la-a.md) | Slice: registrar transferencia embrionaria por la API | `migrador-services` | WEB-003, WEB-004, API-040 | S |

## Fase 2 — Migración por dominio

Un service por ticket, de menor a mayor riesgo, en el mismo orden que el repo api.

| | Ticket | Título | Agente | Depende de | Est. |
|---|---|---|---|---|---|
| 🟡 | [WEB-020](tickets/WEB-020-migrar-catalogoservice.md) | Migrar catalogoService | `migrador-services` | WEB-010, API-050 | S |
| 🟡 | [WEB-021](tickets/WEB-021-migrar-caballoservice-y-vetlimiteservice.md) | Migrar caballoService (y vetLimiteService) | `migrador-services` | WEB-020, API-052, API-063 | L |
| 🟡 | [WEB-022](tickets/WEB-022-migrar-camposervice-tagservice-marcaservice-empres.md) | Migrar campoService, tagService, marcaService, empresaService | `migrador-services` | WEB-021, API-053, API-054, API-051 | S |
| 🟡 | [WEB-023](tickets/WEB-023-migrar-crianzaservice-completo-y-vaciar-crianzasto.md) | Migrar crianzaService completo y vaciar crianzaStore de reglas | `migrador-services` | WEB-021, API-057 | XL |
| ✅ | [WEB-024](tickets/WEB-024-migrar-historialservice.md) | Migrar historialService | `migrador-services` | WEB-021, API-056 | M |
| ✅ | [WEB-025](tickets/WEB-025-migrar-sanidadservice-y-sacar-la-logica-de-los-mod.md) | Migrar sanidadService y sacar la lógica de los modales | `migrador-services` | WEB-024, API-058 | M |
| 🟡 | [WEB-026](tickets/WEB-026-migrar-torneoservice.md) | Migrar torneoService | `migrador-services` | WEB-022, API-059 | S |
| 🟡 | [WEB-027](tickets/WEB-027-migrar-adminservice-superadminservice-moduloservic.md) | Migrar adminService, superAdminService, moduloService, perfilService, transferEmpresaService | `migrador-services` | WEB-022, API-061, API-062, API-032 | M |
| ✅ | [WEB-028](tickets/WEB-028-migrar-notificacionservice-leadsservice-terminosse.md) | Migrar notificacionService, leadsService, terminosService | `migrador-services` | WEB-020, API-060, API-064 | S |

## Fase 3 — Auth, storage y pagos

Perfil desde /me, signed URLs desde la API, checkout por la API.

| | Ticket | Título | Agente | Depende de | Est. |
|---|---|---|---|---|---|
| ✅ | [WEB-030](tickets/WEB-030-useauth-perfil-y-modulos-desde-me.md) | useAuth: perfil y módulos desde /me | `dev-frontend` | WEB-027, API-012, API-032 | M |
| 🟡 | [WEB-031](tickets/WEB-031-storage-via-signed-urls-de-la-api-foto-fichahistor.md) | Storage vía signed URLs de la API (foto, fichaHistorica, imágenes de consulta) | `migrador-services` | WEB-024, API-070 | M |
| 🟡 | [WEB-032](tickets/WEB-032-suscripcion-vet-por-la-api-checkout-y-cancelar.md) | Suscripción vet por la API (checkout y cancelar) | `migrador-services` | WEB-021, API-085 | S |

## Fase 4 — Infra y seguridad

CSP, Vercel con Terraform, e2e.

| | Ticket | Título | Agente | Depende de | Est. |
|---|---|---|---|---|---|
| 🟡 | [WEB-040](tickets/WEB-040-csp-y-headers-con-el-origen-de-la-api.md) | CSP y headers con el origen de la API | `dev-frontend` | WEB-002 | S |
| ⬜ | [WEB-041](tickets/WEB-041-vercel-con-terraform-proyecto-y-variables-por-ambi.md) | Vercel con Terraform: proyecto y variables por ambiente | `dev-frontend` | WEB-001 | S |
| 🟡 | [WEB-042](tickets/WEB-042-code-splitting-y-chunk-de-la-api.md) | Code splitting y chunk de la API | `dev-frontend` | WEB-021 | S |

## Fase 5 — Cutover y limpieza

Borrar el camino Supabase dominio por dominio; sacar supabase-js de todo salvo Auth.

| | Ticket | Título | Agente | Depende de | Est. |
|---|---|---|---|---|---|
| ⬜ | [WEB-050](tickets/WEB-050-cutover-del-front-borrar-el-camino-supabase-domini.md) | Cutover del front: borrar el camino Supabase dominio por dominio | `migrador-services` | WEB-020, WEB-021, WEB-022, WEB-023, WEB-024, WEB-025, WEB-026, WEB-027, WEB-028, WEB-030, WEB-031, WEB-032 | M |
| 🟡 | [WEB-051](tickets/WEB-051-smoke-e2e-con-playwright-contra-staging.md) | Smoke e2e con Playwright contra staging | `qa-frontend` | WEB-030 | M |

## Fase 6 — Superadmin: métricas y trazabilidad

Pestañas nuevas del panel superadmin sobre la Fase 12 del repo api. Spec: `docs/METRICAS-TRAZABILIDAD.md` del repo api. Es UI nueva, no una migración: acá los componentes sí cambian, y solo existe el camino API (sin flag ni camino Supabase).

| | Ticket | Título | Agente | Depende de | Est. |
|---|---|---|---|---|---|
| ✅ | [WEB-060](tickets/WEB-060-codigo-de-soporte-en-los-errores-x-request-id-de-l.md) | Código de soporte en los errores (X-Request-ID de la respuesta) | `dev-frontend` | WEB-004, API-121 | S |
| ✅ | [WEB-061](tickets/WEB-061-pestana-metricas-del-superadmin.md) | Pestaña Métricas del superadmin | `dev-frontend` | WEB-027, WEB-042, API-128 | L |
| ✅ | [WEB-062](tickets/WEB-062-pestana-auditoria-y-vista-de-traza.md) | Pestaña Auditoría y vista de traza | `dev-frontend` | WEB-027, WEB-060, API-127 | L |
| ✅ | [WEB-063](tickets/WEB-063-pestana-seguridad-y-salud.md) | Pestaña Seguridad y salud | `dev-frontend` | WEB-027, API-124, API-128 | M |

## Inventario de services a migrar

| Service | Líneas | RPCs | Storage/Functions | Ticket |
|---|---|---|---|---|
| crianzaService | 1002 | 15 | — | WEB-010, WEB-023 |
| caballoService | 617 | 8 | — | WEB-021 |
| historialService | 424 | 3 | storage | WEB-024, WEB-031 |
| superAdminService | 403 | 2 | 3 functions | WEB-027 |
| sanidadService | 391 | 5 | — | WEB-025 |
| torneoService | 262 | 1 | — | WEB-026 |
| adminService | 194 | 1 | — | WEB-027 |
| suscripcionVetService | 129 | 0 | 2 functions | WEB-032 |
| tagService | 125 | 0 | — | WEB-022 |
| vetLimiteService | 113 | 6 | — | WEB-021 |
| campoService | 113 | 0 | — | WEB-022 |
| moduloService | 111 | 4 | — | WEB-027 |
| fichaHistoricaService | 83 | 0 | storage | WEB-031 |
| leadsService | 77 | 0 | — | WEB-028 |
| catalogoService | 68 | 0 | — | WEB-020 |
| transferEmpresaService | 62 | 2 | — | WEB-027 |
| notificacionService | 51 | 0 | — | WEB-028 |
| terminosService | 51 | 0 | — | WEB-028 |
| fotoService | 48 | 0 | storage | WEB-031 |
| empresaService | 29 | 1 | — | WEB-022 |
| perfilService | 27 | 0 | — | WEB-027 |
| marcaService | 21 | 0 | — | WEB-022 |
| **Total** | **~4.400** | **48** | 2 buckets, 5 functions | |
