import { create } from 'zustand'

interface DespertarState {
  /** La API estaba apagada por inactividad y todavía no contestó. */
  despertando: boolean
  fijar: (activo: boolean) => void
}

export const useDespertarStore = create<DespertarState>()((set, get) => ({
  despertando: false,
  // Llega con cada respuesta: solo avisa a los componentes si cambió.
  fijar: (activo) => {
    if (get().despertando !== activo) set({ despertando: activo })
  },
}))
