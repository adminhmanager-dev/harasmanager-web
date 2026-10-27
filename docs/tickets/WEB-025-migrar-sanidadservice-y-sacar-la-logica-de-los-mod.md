# WEB-025 — Migrar sanidadService y sacar la lógica de los modales

| | |
|---|---|
| **Fase** | 2 · Migración por dominio |
| **Agente sugerido** | `migrador-services` |
| **Depende de** | `WEB-024`, `API-058` |
| **Estimación** | M (1–2 días) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

5 RPCs. Dominio `sanidad`. `NuevoTrabajoSanitarioModal.tsx` deja de agrupar por empresa (lo hace `POST /planes-sanitarios`); `DetallePlanSanitario.tsx` deja de armar el plan de reprogramación.

## Terminado cuando

- [ ] Los dos modales solo arman el payload y muestran el resultado
- [ ] Ambos caminos testeados

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-025`.
