# WEB-062 — Pestaña Auditoría y vista de traza

| | |
|---|---|
| **Fase** | 6 · Superadmin: métricas y trazabilidad |
| **Agente sugerido** | `dev-frontend` |
| **Depende de** | `WEB-027`, `WEB-060`, `API-127` |
| **Estimación** | L (3–5 días) |
| **Estado** | ✅ Hecho |

## Qué hay que hacer

`pages/superadmin/AuditoriaTab.tsx`: tabla con los filtros de `GET /superadmin/auditoria` (en la URL) y paginación keyset ("cargar más", no números de página). Detalle en panel lateral con diff campo a campo antes/después; pide el motivo antes de pedir el detalle salvo para las tablas sin motivo que informa la API; en tablas clínicas muestra que el campo cambió (huella), no el texto. Línea de tiempo de un registro. Vista `/superadmin/trazas/:requestId` con todo lo que dejó un request, accesible pegando el código de soporte. Export CSV con confirmación (y motivo si incluye datos). La pestaña **Actividad** enlaza a la auditoría filtrada por usuario.

## Terminado cuando

- [x] El listado nunca pide `datos_*`
- [x] Sin motivo no se hace el request del detalle sensible
- [x] Pegar un código de soporte completo abre su traza
- [x] Tests de componentes del diff (alta, cambio, baja)

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-062`.
