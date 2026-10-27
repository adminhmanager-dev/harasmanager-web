---
description: Migrar un service completo al doble camino API/Supabase
argument-hint: <nombreService> <dominio>
---

Migrá `src/services/$1.ts` al dominio `$2` siguiendo `.claude/agents/migrador-services.md`:
inventario de funciones → verificación de endpoints en `src/types/api.generated.ts` → doble camino
función por función → tests de ambos caminos → `make check` → informe de funciones migradas, bloqueadas
(endpoint faltante) y lógica detectada que debería irse al backend.
