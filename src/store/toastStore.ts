import { create } from 'zustand'

export interface Toast {
  id: number
  type: 'success' | 'error'
  message: string
  /** Código de soporte de un error de la API (WEB-060). */
  codigo?: string
}

interface ToastState {
  toasts: Toast[]
  pushToast: (type: Toast['type'], message: string, codigo?: string) => void
  dismissToast: (id: number) => void
}

let nextId = 1

const DURACION_MS = 4000
// Con código hay que llegar a leerlo o copiarlo.
const DURACION_CON_CODIGO_MS = 12000

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],

  pushToast: (type, message, codigo) => {
    const id = nextId++
    set((s) => ({ toasts: [...s.toasts, { id, type, message, codigo }] }))
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }))
    }, codigo ? DURACION_CON_CODIGO_MS : DURACION_MS)
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))
