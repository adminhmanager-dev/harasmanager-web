import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { onApiDespertando, onSesionExpirada, onSoloLectura } from './lib/api'
import { getSupabaseClient } from './lib/supabase'
import { useAuthStore } from './store/authStore'
import { useDespertarStore } from './store/despertarStore'
import { useMantenimientoStore } from './store/mantenimientoStore'

// 401 de la API ⇒ cerrar la sesión local (misma salida que el botón de cerrar sesión).
onSesionExpirada(async () => {
  await getSupabaseClient().auth.signOut({ scope: 'local' })
  useAuthStore.getState().clear()
})

onSoloLectura((activo) => useMantenimientoStore.getState().fijar(activo))
onApiDespertando((activo) => useDespertarStore.getState().fijar(activo))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
