# WEB-032 — Suscripción vet por la API (checkout y cancelar)

| | |
|---|---|
| **Fase** | 3 · Auth, storage y pagos |
| **Agente sugerido** | `migrador-services` |
| **Depende de** | `WEB-021`, `API-085` |
| **Estimación** | S (½ día) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

`suscripcionVetService.ts`: `functions.invoke('crear-suscripcion-vet'|'cancelar-suscripcion-vet')` ⇒ `POST /vet/suscripcion/checkout` y `DELETE /vet/suscripcion`. Dominio `suscripcion`. El `init_point` de MercadoPago se abre igual.

## Terminado cuando

- [ ] Checkout sandbox de punta a punta en staging
- [ ] Ambos caminos testeados

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-032`.
