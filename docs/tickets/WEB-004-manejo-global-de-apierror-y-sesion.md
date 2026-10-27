# WEB-004 — Manejo global de ApiError y sesión

| | |
|---|---|
| **Fase** | 0 · Fundaciones |
| **Agente sugerido** | `dev-frontend` |
| **Depende de** | `WEB-002` |
| **Estimación** | S (½ día) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

Interceptar `ApiError`: 401 ⇒ cerrar sesión y redirigir a login; 403/404 ⇒ toast con `detail`; 422 `business_rule` ⇒ mostrar `detail` en el formulario. Un helper `mostrarErrorApi(e)` en `utils/error.ts` que también entiende los errores de Supabase que ya existen.

## Terminado cuando

- [ ] Mismo UX de error para ambos caminos
- [ ] Test del helper con `ApiError` y con errores de Supabase

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-004`.
