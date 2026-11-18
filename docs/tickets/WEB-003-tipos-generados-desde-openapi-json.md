# WEB-003 — Tipos generados desde openapi.json

| | |
|---|---|
| **Fase** | 0 · Fundaciones |
| **Agente sugerido** | `migrador-services` |
| **Depende de** | `WEB-002`, `API-012` |
| **Estimación** | S (½ día) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

`npm install -D openapi-typescript`; `make gen-api` genera `src/types/api.generated.ts` desde la API local (o `OPENAPI_URL`). Helper `type Api<'GET', '/me'>` para extraer tipos de respuesta. El archivo se commitea y CI verifica que esté al día contra el `openapi.json` del repo api (job que lo descarga del último artefacto de CI de la API).

## Terminado cuando

- [ ] `src/types/api.generated.ts` commiteado y protegido de edición manual (deny en `.claude/settings.json`)
- [ ] Job de CI que falla si está desactualizado

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-003`.
