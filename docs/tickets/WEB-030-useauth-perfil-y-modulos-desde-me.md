# WEB-030 — useAuth: perfil y módulos desde /me

| | |
|---|---|
| **Fase** | 3 · Auth, storage y pagos |
| **Agente sugerido** | `dev-frontend` |
| **Depende de** | `WEB-027`, `API-012`, `API-032` |
| **Estimación** | M (1–2 días) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

`cargarPerfilProd` en `hooks/useAuth.ts` hoy lee `usuario` y `membresia` por PostgREST. Con flag `sociedades`: un solo `GET /me` (+ `/me/modulos`) que devuelve rol, sociedad activa y módulos. El listener de `onAuthStateChange` y el login **no cambian**.

## Terminado cuando

- [ ] Login/logout/reset idénticos
- [ ] Un solo round-trip al arrancar en vez de tres
- [ ] Ambos caminos testeados

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-030`.
