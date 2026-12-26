# Smoke e2e (WEB-051)

Recorre en un navegador real lo mínimo que tiene que andar: login, caballos, ficha, alta de una consulta,
programa de cría y salir, como admin y como veterinario.

```bash
npx playwright install chromium   # una vez; o E2E_CHANNEL=chrome para usar el Chrome instalado
npm run e2e                       # local: necesita `make local-supabase` del repo api levantado
E2E_BASE_URL=https://… E2E_PASSWORD=… npm run e2e   # contra un ambiente desplegado
```

| Variable | Para qué |
|---|---|
| `E2E_BASE_URL` | Ambiente a probar. Vacía: levanta Vite con el Supabase local |
| `E2E_PASSWORD` | Contraseña de los dos usuarios. Obligatoria con `E2E_BASE_URL` |
| `E2E_ADMIN_EMAIL`, `E2E_VET_EMAIL` | Por defecto, `admin-a@demo.local` y `vet-con-acceso@demo.local` |
| `E2E_SOLO_LECTURA=1` | No crea la consulta ni acepta términos. **Obligatoria contra producción** |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Si los previews de Vercel tienen protección |

Por qué dominios va (Supabase o API) lo decide el build que se prueba (`VITE_API_DOMINIOS`), no el test.
La consulta de prueba se agenda y se borra en la misma corrida; si el test se corta en el medio, queda una
consulta pendiente que empieza con "Smoke e2e".

## Recorrido completo, solo con la API (WEB-064)

`recorrido.spec.ts` abre todas las pantallas de cada rol y falla si alguna le pide datos a Supabase, si la
API responde con error o si hay un error de JavaScript. Es lo que hay que ver en verde antes de WEB-050.
Necesita la API local apuntando al Supabase local y corre solo con todos los dominios prendidos:

```bash
VITE_API_URL=http://localhost:8000 VITE_API_DOMINIOS='*' npm run e2e
```

## En CI

`.github/workflows/e2e.yml` corre contra cada preview que publica Vercel, o a mano con una URL. Necesita el
secreto `E2E_PASSWORD` (y usuarios falsos en staging); sin él avisa y no corre. No corre contra producción.

## En el cutover (API-101)

Antes y después de mover los datos, con `E2E_BASE_URL` de producción, usuarios propios de prueba y
`E2E_SOLO_LECTURA=1`.
