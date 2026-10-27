# WEB-051 — Smoke e2e con Playwright contra staging

| | |
|---|---|
| **Fase** | 5 · Cutover y limpieza |
| **Agente sugerido** | `qa-frontend` |
| **Depende de** | `WEB-030` |
| **Estimación** | M (1–2 días) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

Login, listado de caballos, ficha, alta de consulta, calendario de cría, logout; por rol (admin, vet). Corre en CI contra el preview con la API de staging y antes/después del cutover de datos (API-101).

## Terminado cuando

- [ ] Verde en CI
- [ ] Es el smoke test del runbook de cutover

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-051`.
