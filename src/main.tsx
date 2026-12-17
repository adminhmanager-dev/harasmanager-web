import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { onSesionExpirada } from './lib/api'
import { getSupabaseClient } from './lib/supabase'
import { useAuthStore } from './store/authStore'

// 401 de la API ⇒ cerrar la sesión local (misma salida que el botón de cerrar sesión).
onSesionExpirada(async () => {
  await getSupabaseClient().auth.signOut({ scope: 'local' })
  useAuthStore.getState().clear()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
