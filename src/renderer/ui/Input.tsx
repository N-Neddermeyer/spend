import { useId, type InputHTMLAttributes } from 'react'
import estilos from './Input.module.css'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  rotulo: string
  erro?: string
}

export function Input({ rotulo, erro, id, ...props }: InputProps) {
  const idGerado = useId()
  const idCampo = id ?? idGerado
  const idErro = `${idCampo}-erro`

  return (
    <div className={estilos.campo}>
      <label htmlFor={idCampo} className={estilos.rotulo}>
        {rotulo}
      </label>
      <input
        id={idCampo}
        className={estilos.input}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? idErro : undefined}
        {...props}
      />
      {erro && (
        <span id={idErro} className={estilos.erro}>
          {erro}
        </span>
      )}
    </div>
  )
}
