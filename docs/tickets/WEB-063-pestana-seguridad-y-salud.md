# WEB-063 — Pestaña Seguridad y salud

| | |
|---|---|
| **Fase** | 6 · Superadmin: métricas y trazabilidad |
| **Agente sugerido** | `dev-frontend` |
| **Depende de** | `WEB-027`, `API-124`, `API-128` |
| **Estimación** | M (1–2 días) |
| **Estado** | ✅ Hecho |

## Qué hay que hacer

`pages/superadmin/SeguridadTab.tsx`: eventos de seguridad filtrables por tipo, severidad, usuario y sociedad, con los umbrales de §4 resaltados; estado de jobs (última corrida, duración, error), último sello y resultado de la verificación con botón "Verificar rango", 5xx y p95 de la última hora desde `/superadmin/salud`. Los eventos `crítica` se muestran como banner en todo el panel superadmin.

## Terminado cuando

- [x] Un `auditoria_alterada` en los datos de prueba muestra el banner en todas las pestañas
- [x] Cada evento enlaza a su traza por `request_id`
- [x] Estados de carga, vacío y error probados

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-063`.
