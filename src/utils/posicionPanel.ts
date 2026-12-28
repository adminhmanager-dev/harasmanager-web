const ANCHO = 320
const MARGEN = 16

/** Dónde abrir un panel `fixed` debajo de su botón sin que se salga de la ventana. */
export function posicionPanel(boton: { left: number; bottom: number }, anchoVentana: number) {
  const width = Math.min(ANCHO, anchoVentana - MARGEN * 2)
  const left = Math.max(MARGEN, Math.min(boton.left, anchoVentana - width - MARGEN))
  return { top: boton.bottom + 6, left, width }
}
