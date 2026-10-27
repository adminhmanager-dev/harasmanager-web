# WEB-023 — Migrar crianzaService completo y vaciar crianzaStore de reglas

| | |
|---|---|
| **Fase** | 2 · Migración por dominio |
| **Agente sugerido** | `migrador-services` |
| **Depende de** | `WEB-021`, `API-057` |
| **Estimación** | XL (> 1 semana, partir en sub-PRs) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

`crianzaService.ts` (972 líneas, 15 RPCs). Dominio `cria` (absorbe `cria_transferencia`). **`reglasParaRegistro` y `sincronizarVencidos` salen de `crianzaStore.ts`** en el camino API: el backend devuelve los recordatorios generados y los estados ya recalculados. El store queda como cache de UI. Partir en sub-PRs por sub-dominio (registros, flushings/embriones, ecografías, recordatorios, ranking/parentesco, eliminaciones, configuración del vet).

## Terminado cuando

- [ ] `crianzaStore.test.ts` adaptado: las reglas se testean en el repo api, acá solo el cache
- [ ] Calendario, panel reproductivo, descendencia y estadísticas sin cambios visibles
- [ ] Ambos caminos testeados

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-023`.
