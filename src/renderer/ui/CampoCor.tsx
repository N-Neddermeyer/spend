import { TriangleAlert } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import estilos from './CampoCor.module.css'

interface CampoCorProps {
  rotulo: string
  valor: string
  // A cada movimento no seletor (prévia).
  onAlterar: (cor: string) => void
  // Ao fechar o seletor (evento nativo `change`): para gravar uma vez só.
  onConfirmar: (cor: string) => void
  // Mostrado embaixo (ex.: contraste baixo); só avisa.
  aviso?: string
}

// Seletor de cor nativo (sem dependência) com o #rrggbb ao lado.
export function CampoCor({ rotulo, valor, onAlterar, onConfirmar, aviso }: CampoCorProps) {
  const id = useId()
  const campo = useRef<HTMLInputElement>(null)
  // O onChange do React é o `input` nativo; o `change` só vem quando o seletor fecha.
  useEffect(() => {
    const elemento = campo.current
    if (!elemento) return
    const confirmar = () => onConfirmar(elemento.value)
    elemento.addEventListener('change', confirmar)
    return () => elemento.removeEventListener('change', confirmar)
  }, [onConfirmar])

  return (
    <div className={estilos.campo}>
      <label htmlFor={id} className={estilos.rotulo}>
        {rotulo}
      </label>
      <span className={estilos.linha}>
        <input
          ref={campo}
          id={id}
          type="color"
          className={estilos.seletor}
          value={valor}
          aria-describedby={aviso ? `${id}-aviso` : undefined}
          onChange={(evento) => onAlterar(evento.target.value)}
        />
        <code className={estilos.hex}>{valor}</code>
      </span>
      {aviso && (
        <span id={`${id}-aviso`} className={estilos.aviso}>
          <TriangleAlert aria-hidden />
          {aviso}
        </span>
      )}
    </div>
  )
}
