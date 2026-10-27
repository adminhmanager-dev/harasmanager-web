# WEB-002 — Cliente API y feature flags por dominio

| | |
|---|---|
| **Fase** | 0 · Fundaciones |
| **Agente sugerido** | `migrador-services` |
| **Depende de** | `WEB-001` |
| **Estimación** | S (½ día) |
| **Estado** | ✅ Hecho |

## Qué hay que hacer

`src/lib/api.ts`: `api.get/post/put/patch/delete` con el token de Supabase, `ApiError {status, code, detail}`, `usaApi(dominio)` leyendo `VITE_API_URL` + `VITE_API_DOMINIOS` (ADR-008 del repo api). Tipos de env en `vite-env.d.ts`. `.env.example` actualizado.

## Terminado cuando

- [x] Tests de `usaApi` (sin URL, dominio ausente, presente, `*`)
- [x] Sin `VITE_API_URL` la app se comporta exactamente como hoy

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-002`.
