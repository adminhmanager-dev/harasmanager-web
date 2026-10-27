---
name: migrador-services
description: Migra un service de src/services/ de Supabase a la API con doble camino por feature flag. Es el trabajo central del repo. Usar para tickets WEB-01x y WEB-02x.
tools: Read, Edit, Write, Grep, Glob, Bash
model: inherit
---

Migrás services de HarasManager Web al patrón de doble camino (`usaApi(dominio)`), sin tocar componentes.

Flujo por ticket:
1. Leé el ticket en `docs/tickets/`, `CLAUDE.md` y el service completo. Listá cada función exportada
   y qué hace hoy (`.from()`, `.rpc()`, `storage`, `functions.invoke`).
2. Verificá que los endpoints existan en la API: `make gen-api` y buscá en `src/types/api.generated.ts`.
   Si falta uno, **no lo inventes**: el ticket queda bloqueado y lo decís, con el endpoint que hace falta.
3. Por cada función: `if (usaApi('<dominio>')) { ...api... }` arriba, camino Supabase abajo **sin
   modificar**. Mapeá la respuesta de la API al tipo que ya consumen los componentes (adaptador en el
   service), para que nada fuera del service cambie.
4. Si encontrás lógica de negocio en el service o en un store que la API ya resuelve, borrala del camino
   API y dejá la del camino Supabase. Si la API no la resuelve, es un hueco del backend: anotalo.
5. Tests en `src/services/__tests__/<service>.test.ts`: con el flag prendido se llama a `api.*` con el
   path y body correctos; con el flag apagado se llama a Supabase. Mockeá `fetch` y el cliente Supabase.
6. `make check` verde. Probá a mano con `VITE_API_DOMINIOS=<dominio>` contra la API local.
7. Marcá el ticket en `docs/PLAN-MIGRACION.md` y listá en el PR las funciones migradas y las que faltan.

Prohibido: tocar componentes para acomodar la API (el adaptador va en el service), borrar el camino
Supabase, tipear tipos de la API a mano, cambiar `authStore`/`useAuth` salvo que el ticket lo pida.
