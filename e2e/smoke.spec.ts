import { expect, test, type Page } from '@playwright/test'

const remoto = !!process.env.E2E_BASE_URL
// Contra un ambiente desplegado la contraseña es obligatoria; la de acá es la de los usuarios falsos locales.
const PASSWORD = process.env.E2E_PASSWORD ?? (remoto ? '' : 'demo1234')
const ADMIN = process.env.E2E_ADMIN_EMAIL ?? 'admin-a@demo.local'
const VET = process.env.E2E_VET_EMAIL ?? 'vet-con-acceso@demo.local'
const SOLO_LECTURA = process.env.E2E_SOLO_LECTURA === '1'

/** Preview de Vercel con protección: cambia el secreto por una cookie de este contexto. */
async function saltarProteccion(page: Page) {
  const secreto = process.env.VERCEL_AUTOMATION_BYPASS_SECRET
  if (!secreto) return
  await page.request.get('/', {
    headers: { 'x-vercel-protection-bypass': secreto, 'x-vercel-set-bypass-cookie': 'true' },
  })
}

async function entrar(page: Page, email: string, inicio: RegExp) {
  expect(PASSWORD, 'Falta E2E_PASSWORD').not.toBe('')
  await saltarProteccion(page)
  await page.goto('/login')
  await page.locator('#email').fill(email)
  await page.locator('#password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page).toHaveURL(inicio)
  await expect(page.getByRole('heading', { name: 'Panel', exact: true })).toBeVisible()
}

/** Los usuarios falsos aceptan los términos la primera vez; con usuarios reales eso lo hace la persona. */
async function aceptarTerminosSiAparecen(page: Page) {
  const leer = page.getByRole('button', { name: 'Ver Términos y Condiciones' })
  const caballos = page.getByRole('button', { name: /historial/i }).first()
  await expect(caballos).toBeVisible()
  // El modal llega con una consulta aparte: se le da un momento antes de darlo por aceptado.
  const aparecio = await leer.waitFor({ timeout: 3_000 }).then(() => true, () => false)
  if (!aparecio) return
  expect(SOLO_LECTURA, 'Este usuario todavía no aceptó los términos: entrá una vez a mano').toBe(false)
  await leer.click()
  const aceptar = page.getByRole('button', { name: 'Acepto los Términos y Condiciones' })
  await expect(aceptar).toBeVisible()
  // Se habilita al llegar al final: rueda del mouse sobre el texto, como una persona.
  await page.mouse.move(640, 360)
  await expect(async () => {
    await page.mouse.wheel(0, 20_000)
    await expect(aceptar).toBeEnabled({ timeout: 500 })
  }).toPass({ timeout: 10_000 })
  await aceptar.click()
  await expect(aceptar).toBeHidden()
}

async function abrirPrimeraFicha(page: Page) {
  await page.goto('/caballos')
  await expect(page.getByPlaceholder('Buscar por nombre o RP…')).toBeVisible()
  await aceptarTerminosSiAparecen(page)
  await page.getByRole('button', { name: /historial/i }).first().click()
  await expect(page).toHaveURL(/\/caballos\/[0-9a-f-]{36}\/historial/)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

async function salir(page: Page) {
  await page.getByRole('button', { name: 'Cerrar sesión' }).click()
  await expect(page).toHaveURL(/\/(landing|login)/)
  // La sesión se cerró de verdad: una página privada no abre.
  await page.goto('/caballos')
  await expect(page).toHaveURL(/\/(landing|login)/)
}

test('credenciales incorrectas no entran', async ({ page }) => {
  await saltarProteccion(page)
  await page.goto('/login')
  await page.locator('#email').fill('nadie@demo.local')
  await page.locator('#password').fill('no-es-la-clave')
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page.getByText('Credenciales incorrectas.')).toBeVisible()
  await expect(page).toHaveURL(/\/login/)
})

test('admin: caballos, ficha, calendario de cría y salir', async ({ page }) => {
  await entrar(page, ADMIN, /\/dashboard/)
  await abrirPrimeraFicha(page)
  await page.goto('/centro-cria/programa')
  await expect(page.getByRole('heading', { name: 'Programa semanal' })).toBeVisible()
  await salir(page)
})

test('vet: caballos, ficha, alta de consulta y salir', async ({ page }) => {
  await entrar(page, VET, /\/panel-vet/)
  await abrirPrimeraFicha(page)

  if (!SOLO_LECTURA) {
    // Agendada: es la que después se puede borrar, así el smoke no deja datos.
    const marca = `Smoke e2e ${Date.now()}`
    await page.getByRole('button', { name: 'Nueva consulta' }).click()
    const form = page.locator('#nueva-consulta-form')
    await form.locator('select').first().selectOption({ index: 1 })
    await form.getByLabel(/Agendar para más adelante/).check()
    await form.getByPlaceholder('Descripción del diagnóstico…').fill(marca)
    await page.getByRole('button', { name: 'Agendar consulta' }).click()
    await expect(form).toBeHidden()

    await page.getByRole('button', { name: 'Clínico' }).click()
    const tarjeta = page.locator('[id^="consulta-"]').filter({ hasText: marca })
    await expect(tarjeta).toBeVisible()
    page.once('dialog', (d) => void d.accept())
    await tarjeta.getByRole('button', { name: 'Eliminar la consulta agendada' }).click()
    await expect(tarjeta).toHaveCount(0)
  }
  await salir(page)
})
