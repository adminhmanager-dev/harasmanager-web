# WEB-050 — Cutover del front: borrar el camino Supabase dominio por dominio

| | |
|---|---|
| **Fase** | 5 · Cutover y limpieza |
| **Agente sugerido** | `migrador-services` |
| **Depende de** | `WEB-020`, `WEB-021`, `WEB-022`, `WEB-023`, `WEB-024`, `WEB-025`, `WEB-026`, `WEB-027`, `WEB-028`, `WEB-030`, `WEB-031`, `WEB-032` |
| **Estimación** | M (1–2 días) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

Por cada dominio con ≥ 2 semanas estable en producción por la API: borrar el bloque Supabase del service, el flag del dominio y los tests del camino viejo. Al final `usaApi` desaparece y `supabase.ts` solo se usa en `useAuth`. **Precondición de API-101** (movimiento de datos): todos los dominios por la API.

## Terminado cuando

- [ ] `grep -r "\.from(\|\.rpc(\|functions.invoke\|storage.from" src/` devuelve 0 resultados fuera de `useAuth.ts`
- [ ] `VITE_API_DOMINIOS` eliminada del código y de Vercel
- [ ] Bundle sin `vendor-supabase` salvo auth

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-050`.
