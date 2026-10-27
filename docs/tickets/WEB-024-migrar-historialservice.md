# WEB-024 — Migrar historialService

| | |
|---|---|
| **Fase** | 2 · Migración por dominio |
| **Agente sugerido** | `migrador-services` |
| **Depende de** | `WEB-021`, `API-056` |
| **Estimación** | M (1–2 días) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

Consultas, medicamentos, partes afectadas, anulación. Dominio `historial`. Las imágenes de consulta esperan WEB-031.

## Terminado cuando

- [ ] Anular solo por el autor (la API devuelve 403; la UI ya oculta el botón)
- [ ] Ambos caminos testeados

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-024`.
