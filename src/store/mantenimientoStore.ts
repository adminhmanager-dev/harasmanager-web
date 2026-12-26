import { create } from 'zustand'

interface MantenimientoState {
  /** La API está en solo lectura (mudanza de datos): se puede consultar, no guardar. */
  soloLectura: boolean
  fijar: (activo: boolean) => void
}

export const useMantenimientoStore = create<MantenimientoState>()((set, get) => ({
  soloLectura: false,
  // Llega con cada respuesta: solo avisa a los componentes si cambió.
  fijar: (activo) => {
    if (get().soloLectura !== activo) set({ soloLectura: activo })
  },
}))
