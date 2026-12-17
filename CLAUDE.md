# HarasManager Web — Briefing para Claude Code

## Qué es este repo

Frontend de HarasManager (gestión equina multi-tenant): **React 19 + Vite + TypeScript +
Tailwind v4 + Zustand + React Router v7**, gestionado con **Node.js 24 + npm** (ADR-009 del repo api). Es la copia del
`frontend/` del repo legado `Facundo-Arroquy/HarasManager`, en proceso de migrar de hablar
directo con Supabase a consumir `harasmanager-api` (FastAPI).

- **Backend:** repo hermano `harasmanager-api`. Contrato: su `openapi.json` → `src/types/api.generated.ts`.
- **Auth:** Supabase Auth **se queda**. Login, reset y sesión no cambian. El token de Supabase
  se manda a la API como `Authorization: Bearer`.
- **Plan:** `docs/PLAN-MIGRACION.md` → `docs/tickets/WEB-NNN-*.md`. Las decisiones de arquitectura
  (ADRs) viven en el repo api, `docs/adr/`; acá se referencian, no se duplican.

## Cómo correr

```bash
make setup      # .env.local + npm install
make dev        # http://localhost:5173
make check      # lint + typecheck + test + build (= CI)
make gen-api    # regenera tipos desde la API local (:8000)
make up         # front + API + DB con docker compose (requiere ../harasmanager-api clonado al lado)
```

## La regla de la migración: un camino por dominio, decidido por flag

```ts
// src/services/crianzaService.ts
import { api, usaApi } from '../lib/api'

export async function registrarTransferencia(payload: Payload) {
  if (usaApi('cria_transferencia')) {
    return api.post<Resultado>('/cria/transferencias', payload)
  }
  // camino actual por Supabase, intacto hasta WEB-050
  return supabase.rpc('registrar_transferencia_embrionaria', { ... })
}
```

- `VITE_API_URL` vacío ⇒ todo por Supabase (producción arranca así).
- `VITE_API_DOMINIOS=catalogos,cria` ⇒ esos dominios por la API. `*` ⇒ todos.
- El camino viejo **no se borra** hasta que el dominio lleve 2 semanas estable en producción.
- Los **componentes y stores no saben** por dónde va: solo los services deciden.

## Estructura

```
src/
├── lib/
│   ├── supabase.ts        # cliente Supabase (auth; datos hasta que migre cada dominio)
│   └── api.ts             # cliente API + usaApi(dominio) + ApiError
├── services/              # TODAS las llamadas a datos. Uno por dominio. Doble camino durante la migración.
├── store/                 # Zustand: authStore, crianzaStore, toastStore
├── hooks/                 # useAuth y utilitarios de UI
├── components/            # domain/ layout/ centro-cria/ ui/
├── pages/                 # una carpeta por sección
├── types/                 # tipos propios + api.generated.ts (NO editar a mano)
└── utils/                 # helpers puros
```

## Reglas obligatorias

**Frontend**
- Esto es **Vite**, no Next.js: nunca `"use client"` ni `"use server"`.
- Tailwind v4: `@import "tailwindcss"` en CSS. Sin `tailwind.config.js`.
- **Lógica de negocio solo en services o en el backend**, nunca en componentes ni stores. Si al
  migrar un service encontrás lógica en un componente/store (`reglasParaRegistro`,
  `sincronizarVencidos`, armado de planes sanitarios), **se mueve al backend**: ticket en el repo api.
- Tipos de la API desde `src/types/api.generated.ts` (`make gen-api`). Prohibido tipearlos a mano.
- Errores de la API: `ApiError` con `status`, `code`, `detail`. Mostrar `detail`; decidir por `code`.
- Mantener `tsc --noEmit` y `eslint` sin errores. Warnings existentes no se agrandan.

**Supabase (mientras dure la convivencia)**
- No crear usuarios desde el front: el admin invita (por la API cuando exista API-061).
- No saltear RLS. No usar `service_role` jamás en el front.
- No tocar el schema desde este repo. Ni el `supabase/` del repo legado: eso lo gobierna el repo api (ADR-004).
- **No agregar sección de "Transferencias" en la página de Caballos** (decisión histórica: se gestiona desde Centro de Cría).

**Seguridad**
- CSP en `vercel.json`: si se agrega un origen (API, CDN), se actualiza ahí. Nunca `unsafe-eval`.
- Sin secretos: solo `VITE_SUPABASE_ANON` (pública por diseño) y URLs. `.env.local` ignorado.

**Lo que NO hacer**
- No reescribir pantallas "aprovechando" la migración. Un ticket = un service, mismos componentes.
- No borrar el camino Supabase de un dominio antes de WEB-050 para ese dominio.
- No agregar dependencias sin justificar en el PR. `npm install <pkg>` deja `package-lock.json` actualizado; CI usa `npm ci`.

## Agentes y comandos

| | Para qué |
|---|---|
| `migrador-services` | Migrar un service al doble camino (el trabajo principal de este repo) |
| `dev-frontend` | Features y fixes de UI que no son migración |
| `qa-frontend` | Tests de services (ambos caminos), smoke e2e |
| `revisor-frontend` | Revisión de un diff: flags, tipos, lógica fuera de lugar, CSP |
| `/ticket WEB-NNN` | Flujo completo de un ticket |
| `/migrar <service>` | Atajo para migrar un service completo |

## Git

- `main` deploya a producción en Vercel. Preview por PR con `VITE_API_DOMINIOS=*` contra la API de staging.
- Rama por ticket: `feat/WEB-NNN-slug`. Commit: `feat(WEB-NNN): título`. PR con el template, revisión del otro dev.
