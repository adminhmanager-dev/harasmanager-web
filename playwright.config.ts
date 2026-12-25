/**
 * Smoke e2e (WEB-051).
 *
 *   npm run e2e                          Supabase local + Vite (usuarios falsos de `make local-supabase`)
 *   E2E_BASE_URL=https://… npm run e2e   contra un ambiente desplegado (hace falta E2E_PASSWORD)
 *
 * Variables: ver e2e/README.md.
 */
import { defineConfig, devices } from '@playwright/test'

const remoto = process.env.E2E_BASE_URL
const PUERTO = 5199

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    // E2E_CHANNEL=chrome usa el Chrome instalado en vez del Chromium de Playwright.
    channel: process.env.E2E_CHANNEL || undefined,
    baseURL: remoto ?? `http://localhost:${PUERTO}`,
    actionTimeout: 10_000,
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    screenshot: 'only-on-failure',
    // Sin traces: guardan los requests, con el token de sesión adentro.
    trace: 'off',
  },
  webServer: remoto
    ? undefined
    : {
        command: `npx vite --mode supabase-local --port ${PUERTO} --strictPort`,
        url: `http://localhost:${PUERTO}`,
      },
})
