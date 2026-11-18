# WEB-001 — Repo con bun, Makefile, Docker y CI

| | |
|---|---|
| **Fase** | 0 · Fundaciones |
| **Agente sugerido** | `dev-frontend` |
| **Depende de** | — |
| **Estimación** | S (½ día) |
| **Estado** | ✅ Hecho |

## Qué hay que hacer

Copia del `frontend/` legado como raíz del repo; `bun.lock`; `Makefile` (`setup/dev/check`); `Dockerfile` dev/prod (nginx) y `docker-compose.yml` que incluye el del repo api; GitHub Actions con `bun run check`. **2026-11-18:** bun reemplazado por Node 24 + npm (ADR-009 del repo api).

## Terminado cuando

- [x] `make setup && make dev` en limpio
- [x] CI verde
- [x] Lint 0 errores, tests y build iguales a los del repo legado

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-001`.
