import { expect, test, type Page } from '@playwright/test'

// WEB-064: con todos los dominios por la API, ninguna pantalla le pide datos a Supabase (condición de
// WEB-050) y ninguna falla. Solo mira. Corre cuando el front que se prueba tiene VITE_API_DOMINIOS=*:
//   VITE_API_URL=http://localhost:8000 VITE_API_DOMINIOS='*' npm run e2e
const remoto = !!process.env.E2E_BASE_URL
test.skip(remoto || process.env.VITE_API_DOMINIOS !== '*', 'Solo en local, con todos los dominios por la API')

const PASSWORD = process.env.E2E_PASSWORD ?? 'demo1234'

const PANTALLAS: Record<string, { email: string; rutas: string[] }> = {
  admin: {
    email: 'admin-a@demo.local',
    rutas: [
      '/dashboard', '/calendario', '/caballos', '/sanidad', '/descendencia', '/admin', '/transferencias', '/config',
      '/centro-cria/caballos', '/centro-cria/programa', '/centro-cria/flushing-ovulados', '/centro-cria/recordatorios',
      '/centro-cria/transferencias', '/centro-cria/embriones', '/centro-cria/estadisticas',
      '/centro-cria/config/padrillos', '/centro-cria/config/vet', '/torneos',
    ],
  },
  vet: {
    email: 'vet-con-acceso@demo.local',
    rutas: [
      '/panel-vet', '/calendario', '/caballos', '/sanidad', '/config-vet/suscripcion', '/config-vet/campos',
      '/config-vet/datos', '/revision-preventa', '/transferir-vet', // sin cría: no tiene el módulo
    ],
  },
  superadmin: { email: 'superadmin@demo.local', rutas: ['/superadmin'] },
}

/** Junta los pedidos de datos a Supabase y las respuestas de error de la API. */
function vigilar(page: Page) {
  const problemas: string[] = []
  page.on('request', (r) => {
    if (/\/(rest|functions|storage)\/v1\//.test(r.url())) problemas.push(`Supabase: ${r.method()} ${new URL(r.url()).pathname}`)
  })
  page.on('response', (r) => {
    if (r.url().includes('/api/v1/') && r.status() >= 400) {
      problemas.push(`API ${r.status()}: ${r.request().method()} ${new URL(r.url()).pathname}`)
    }
  })
  page.on('pageerror', (e) => problemas.push(`Error de JS: ${e.message}`))
  return problemas
}

test('sin sesión: landing, registro y legales', async ({ page }) => {
  const problemas = vigilar(page)
  for (const ruta of ['/landing', '/registro-veterinario', '/legales/terminos', '/legales/privacidad']) {
    await page.goto(ruta)
    await page.waitForLoadState('networkidle')
    expect.soft(problemas.splice(0), ruta).toEqual([])
  }
})

for (const [rol, { email, rutas }] of Object.entries(PANTALLAS)) {
  test(`${rol}: todas las pantallas andan solo con la API`, async ({ page }) => {
    test.setTimeout(180_000)
    const problemas = vigilar(page)
    await page.goto('/login')
    await page.locator('#email').fill(email)
    await page.locator('#password').fill(PASSWORD)
    await page.getByRole('button', { name: 'Ingresar' }).click()
    await expect(page).not.toHaveURL(/\/login/)
    for (const ruta of rutas) {
      await test.step(ruta, async () => {
        await page.goto(ruta)
        await page.waitForLoadState('networkidle')
        // Si el rol no llega a la pantalla, no se probó nada.
        expect.soft(new URL(page.url()).pathname, 'redirigió').toBe(ruta)
        expect.soft(problemas.splice(0), ruta).toEqual([])
      })
    }
    if (rol !== 'superadmin') return
    for (const pestana of ['Usuarios', 'Veterinarios', 'Actividad', 'Leads', 'Métricas', 'Auditoría', 'Seguridad']) {
      await test.step(pestana, async () => {
        await page.getByRole('button', { name: new RegExp(`^${pestana}`) }).first().click()
        await page.waitForLoadState('networkidle')
        expect.soft(problemas.splice(0), pestana).toEqual([])
      })
    }
  })
}
