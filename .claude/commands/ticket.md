---
description: Tomar un ticket WEB-NNN e implementarlo completo
argument-hint: WEB-NNN
---

Implementá el ticket $ARGUMENTS:

1. Leé `docs/tickets/$ARGUMENTS-*.md` y `CLAUDE.md`. Verificá sus dependencias en `docs/PLAN-MIGRACION.md`
   (incluidas las `API-*`, que viven en el repo api: si el endpoint no existe en `src/types/api.generated.ts`
   tras `make gen-api`, el ticket está bloqueado; decilo y parás).
2. Si es migración de un service, usá el agente `migrador-services`; si es UI, `dev-frontend`.
3. Tests con `qa-frontend`. `make check` verde.
4. Revisión con `revisor-frontend`. Corregí bloqueantes.
5. Marcá el ticket en `docs/PLAN-MIGRACION.md`. Commit `feat($ARGUMENTS): <título>` en `feat/$ARGUMENTS-<slug>`.
