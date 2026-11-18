# WEB-021 — Migrar caballoService (y vetLimiteService)

| | |
|---|---|
| **Fase** | 2 · Migración por dominio |
| **Agente sugerido** | `migrador-services` |
| **Depende de** | `WEB-020`, `API-052`, `API-063` |
| **Estimación** | L (3–5 días) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

`caballoService.ts` (617 líneas, 8 RPCs) + `vetLimiteService.ts` (6 RPCs). Dominios `caballos` y `vet`. Incluye listados por rol, alta/edición, baja, operaciones de vet, límite freemium. Partir en sub-PRs: listados → escritura sociedad → operaciones vet.

Consumidor nuevo desde el PR #137 del legado: **Yeguas preñadas** (`/prenadas`) usa
`listar`/`listarDelVeterinario` y filtra por `prenada` y `fecha_prenez`; esos campos tienen que
seguir viniendo en el camino API. `NuevoCaballoModal` ahora acepta `initialValues` (fecha de
nacimiento, categoría, padre y madre) y `CaballosPage` lo abre desde `location.state.nuevoCaballo`.

## Terminado cuando

- [ ] `importarCaballos` (utils) sigue funcionando: la importación masiva pasa por el endpoint de alta
- [ ] Tests de ambos caminos por función
- [ ] Sin cambios en `pages/caballos`

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-021`.
