# WEB-041 — Vercel con Terraform: proyecto y variables por ambiente

| | |
|---|---|
| **Fase** | 4 · Infra y seguridad |
| **Agente sugerido** | `dev-frontend` |
| **Depende de** | `WEB-001` |
| **Estimación** | S (½ día) |
| **Estado** | ⬜ Pendiente |

## Qué hay que hacer

`infra/terraform` (provider `vercel/vercel`): importar el proyecto existente y gestionar `VITE_*` por ambiente. Los flags de producción quedan versionados.

## Terminado cuando

- [ ] `terraform plan` sin cambios tras el import
- [ ] Cambiar un flag = PR a `prod.tfvars` + apply

## Notas para quien lo implemente

- Leer `CLAUDE.md` antes de empezar. Las dependencias `API-*` viven en el repo `harasmanager-api`:
  si el endpoint no está en `src/types/api.generated.ts` después de `make gen-api`, el ticket está bloqueado.
- El camino Supabase no se toca ni se borra (salvo en WEB-050). Los componentes tampoco.
- Al terminar: marcar en `docs/PLAN-MIGRACION.md`. Comando: `/ticket WEB-041`.
