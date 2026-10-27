# WEB-031 — Storage vía signed URLs de la API (foto, fichaHistorica, imágenes de consulta)

| | |
|---|---|
| **Fase** | 3 · Auth, storage y pagos |
| **Agente sugerido** | `migrador-services` |
| **Depende de** | `WEB-024`, `API-070` |
| **Estimación** | M (1–2 días) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

`fotoService.ts`, `fichaHistoricaService.ts` y la parte de storage de `historialService.ts`: pedir a `POST /archivos/signed-url` y subir/leer con la URL firmada. Dominio `archivos`. `storage.from(...)` queda solo en el camino viejo.

## Terminado cuando

- [ ] Subir foto, ver foto, exportar ficha histórica funcionan con el flag
- [ ] Ambos caminos testeados

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-031`.
