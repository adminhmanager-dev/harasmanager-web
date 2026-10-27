/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON: string
  /** URL base de harasmanager-api (sin /api/v1). Ausente ⇒ todo por Supabase. */
  readonly VITE_API_URL?: string
  /** Dominios que van por la API, separados por coma. `*` = todos. */
  readonly VITE_API_DOMINIOS?: string
}
