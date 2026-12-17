# HarasManager Web

Frontend de [HarasManager](https://github.com/Facundo-Arroquy/HarasManager), sistema multi-tenant
de gestión equina. React 19 + Vite + TypeScript + Tailwind v4 + Zustand, con **Node.js 24** y npm. En migración
de Supabase directo a [`harasmanager-api`](../harasmanager-api) (FastAPI), dominio por dominio con
feature flags.

- **Plan y tickets:** [`docs/PLAN-MIGRACION.md`](docs/PLAN-MIGRACION.md) · [`docs/tickets/`](docs/tickets/)
- **Arquitectura de la migración:** [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md)
- **Para agentes de Claude Code:** [`CLAUDE.md`](CLAUDE.md)

## Levantar en local

Requisitos: [Node.js](https://nodejs.org) 24+ (ver `.nvmrc`) y npm, `make`. Docker solo para `make up`.

```bash
make setup     # .env.local + npm install  → completar VITE_SUPABASE_URL y VITE_SUPABASE_ANON
make dev       # http://localhost:5173
make check     # lint + typecheck + test + build (= CI)
make help
```

Con `VITE_API_URL` vacío la app funciona 100% contra Supabase, como hoy. Para probar la API:
`VITE_API_URL=http://localhost:8000` y `VITE_API_DOMINIOS=<dominios>` (ver `.env.example`), con la
API corriendo (`make dev` en `harasmanager-api`). `make up` levanta las tres cosas con docker compose.

## Deploy

Vercel desde `main`. Variables por ambiente en Vercel (opcionalmente gestionadas con Terraform,
`infra/terraform/`). Preview de cada PR con todos los flags prendidos contra la API de staging.
