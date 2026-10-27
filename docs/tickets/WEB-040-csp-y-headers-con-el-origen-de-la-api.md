# WEB-040 — CSP y headers con el origen de la API

| | |
|---|---|
| **Fase** | 4 · Infra y seguridad |
| **Agente sugerido** | `dev-frontend` |
| **Depende de** | `WEB-002` |
| **Estimación** | S (½ día) |
| **Estado** | 🟡 Parcial |

## Qué hay que hacer

`vercel.json`: `connect-src` incluye el dominio de la API (hoy `*.up.railway.app` y `api.harasmanager.com` como placeholder: ajustar al dominio real). `img-src` para signed URLs. Revisar que nada requiera `unsafe-eval`.

## Terminado cuando

- [ ] Cero violaciones de CSP en consola con todos los flags prendidos en preview

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-040`.
