# WEB-042 — Code splitting y chunk de la API

| | |
|---|---|
| **Fase** | 4 · Infra y seguridad |
| **Agente sugerido** | `dev-frontend` |
| **Depende de** | `WEB-021` |
| **Estimación** | S (½ día) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

El build avisa de chunks > 500 kB (`ImportarCaballosModal` con exceljs: 948 kB). `import()` dinámico para exceljs y las páginas pesadas; `manualChunks` revisado (el chunk `vendor-supabase` se achica al final).

## Terminado cuando

- [ ] Ningún chunk inicial > 500 kB
- [ ] Lighthouse performance no empeora

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-042`.
