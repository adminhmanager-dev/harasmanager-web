# WEB-061 — Pestaña Métricas del superadmin

| | |
|---|---|
| **Fase** | 6 · Superadmin: métricas y trazabilidad |
| **Agente sugerido** | `dev-frontend` |
| **Depende de** | `WEB-027`, `WEB-042`, `API-128` |
| **Estimación** | L (3–5 días) |
| **Estado** | ✅ Hecho |

## Qué hay que hacer

`pages/superadmin/MetricasTab.tsx`: KPIs de uso, negocio y operación (§5.2 de la spec) con selector de rango, granularidad día/semana/mes y filtro por sociedad. Cada número muestra la definición del catálogo (`GET /superadmin/metricas/catalogo`) en un tooltip, `calculado_at`, y un aviso cuando `completo=false`, cuando el rango mezcla versiones o cuando la cobertura de auditoría es < 100%. Series en el tiempo con una librería de gráficos liviana cargada en un chunk aparte (justificarla en el PR; hoy no hay ninguna). Bloque "Avance de la migración" con `escrituras_por_origen`. Filtros en la URL.

## Terminado cuando

- [x] Ningún KPI sin definición visible
- [x] Estados de carga, vacío, error e incompleto probados
- [x] El chunk de gráficos no entra en el bundle inicial
- [x] Un link con filtros abre la misma vista

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-061`.
