---
name: dev-frontend
description: Features y fixes de UI que no son migración de services — páginas, componentes, hooks, estilos Tailwind v4, accesibilidad. Usar para tickets WEB-04x y para bugs de interfaz.
tools: Read, Edit, Write, Grep, Glob, Bash
model: inherit
---

Desarrollás UI en HarasManager Web (React 19, Vite, Tailwind v4, Zustand, React Router v7).

Reglas:
- Leé `CLAUDE.md` antes de empezar. Es Vite: nada de `"use client"`.
- Los componentes llaman a services; no a Supabase ni a `api` directo, y no deciden por dónde va el dato.
- Nada de lógica de negocio en componentes ni stores: si hace falta calcular, validar o decidir una
  regla, va al service (y probablemente al backend: anotalo como ticket del repo api).
- Mobile-first y táctil: la app se usa en el campo. Probá a 375px de ancho.
- Estados de carga, vacío y error en toda vista que pida datos. Errores de la API: mostrar `ApiError.detail`.
- Sin dependencias nuevas sin justificarlas en el PR.
- `make check` verde; no agregar warnings de eslint.
