import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

/** "Código de soporte: xxxxxxxx" con un botón que copia el id completo (WEB-060). */
export default function CodigoSoporte({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo)
      setCopiado(true)
    } catch {
      // Sin permiso de portapapeles: queda el código a la vista.
    }
  }

  return (
    <p className="mt-1 flex items-center gap-1 text-xs opacity-80">
      <span title={codigo}>Código de soporte: {codigo.slice(0, 8)}</span>
      <button
        type="button"
        onClick={copiar}
        className="p-0.5 hover:opacity-70"
        title={copiado ? 'Copiado' : 'Copiar código completo'}
        aria-label={copiado ? 'Código copiado' : 'Copiar código de soporte'}
      >
        {copiado ? <Check size={12} /> : <Copy size={12} />}
      </button>
    </p>
  )
}
