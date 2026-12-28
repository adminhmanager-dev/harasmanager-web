# WEB-060 — Código de soporte en los errores (X-Request-ID de la respuesta)

| | |
|---|---|
| **Fase** | 6 · Superadmin: métricas y trazabilidad |
| **Agente sugerido** | `dev-frontend` |
| **Depende de** | `WEB-004`, `API-121` |
| **Estimación** | S (½ día) |
| **Estado** | ✅ Hecho |

## Qué hay que hacer

`src/lib/api.ts` lee el `X-Request-ID` de la respuesta (lo genera el servidor: ADR-015 punto 3, el que mande el cliente no es clave de traza) y lo adjunta a `ApiError`; si la respuesta no llegó (error de red), no hay código. `mostrarErrorApi` muestra "Código de soporte: xxxxxxxx" (8 primeros caracteres) con botón para copiar el id completo. Un usuario que reporta un error le da al superadmin la clave de `/superadmin/trazas/{id}`. El camino Supabase no puede llevarlo: se documenta.

## Terminado cuando

- [x] El código mostrado es el header de la respuesta, no uno generado en el cliente (test)
- [x] Los toasts de error de la API muestran el código y se puede copiar
- [x] Sin cambios para errores del camino Supabase

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-060`.
