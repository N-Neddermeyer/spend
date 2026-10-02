import { useId, type SelectHTMLAttributes } from 'react'
import estilosInput from './Input.module.css'

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  rotulo: string
}

export function Select({ rotulo, id, children, ...props }: SelectProps) {
  const idGerado = useId()
  const idCampo = id ?? idGerado

  return (
    <div className={estilosInput.campo}>
      <label htmlFor={idCampo} className={estilosInput.rotulo}>
        {rotulo}
      </label>
      <select id={idCampo} className={estilosInput.input} {...props}>
        {children}
      </select>
    </div>
  )
}
