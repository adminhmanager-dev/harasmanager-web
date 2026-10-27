# WEB-028 — Migrar notificacionService, leadsService, terminosService

| | |
|---|---|
| **Fase** | 2 · Migración por dominio |
| **Agente sugerido** | `migrador-services` |
| **Depende de** | `WEB-020`, `API-060`, `API-064` |
| **Estimación** | S (½ día) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

Dominios `alertas` y `legales`. `POST /leads` es público (landing).

## Terminado cuando

- [ ] La landing sigue funcionando sin sesión
- [ ] Ambos caminos testeados

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-028`.
