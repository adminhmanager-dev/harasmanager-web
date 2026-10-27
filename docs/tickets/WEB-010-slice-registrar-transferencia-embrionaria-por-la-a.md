# WEB-010 — Slice: registrar transferencia embrionaria por la API

| | |
|---|---|
| **Fase** | 1 · Slice vertical |
| **Agente sugerido** | `migrador-services` |
| **Depende de** | `WEB-003`, `WEB-004`, `API-040` |
| **Estimación** | S (½ día) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

En `crianzaService.ts`, solo `registrarTransferencia`: `usaApi('cria_transferencia')` ⇒ `api.post('/cria/transferencias')`; si no, la RPC actual. Adaptar la respuesta al tipo que ya consume `crianzaStore`. Es el primer dominio real; valida el patrón entero.

## Terminado cuando

- [ ] Con flag apagado nada cambia (test)
- [ ] Con flag prendido contra la API de staging, la transferencia queda igual que por RPC (comparar filas, ticket API-041)
- [ ] Preview de Vercel con `VITE_API_DOMINIOS=cria_transferencia`

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-010`.
