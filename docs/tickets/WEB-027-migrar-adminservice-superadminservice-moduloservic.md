# WEB-027 — Migrar adminService, superAdminService, moduloService, perfilService, transferEmpresaService

| | |
|---|---|
| **Fase** | 2 · Migración por dominio |
| **Agente sugerido** | `migrador-services` |
| **Depende de** | `WEB-022`, `API-061`, `API-062`, `API-032` |
| **Estimación** | M (1–2 días) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

Dominios `admin`, `superadmin`, `sociedades`. `functions.invoke('create-user')` y `eliminar-usuario` pasan a endpoints de la API. `getMisAccesos` ⇒ `GET /me/modulos`.

## Terminado cuando

- [ ] Invitar usuario y eliminar usuario funcionan por la API en staging
- [ ] Ambos caminos testeados

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-027`.
