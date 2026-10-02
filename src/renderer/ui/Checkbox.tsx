import type { InputHTMLAttributes } from 'react'
import estilos from './Checkbox.module.css'

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  rotulo: string
}

export function Checkbox({ rotulo, ...props }: CheckboxProps) {
  return (
    <label className={estilos.checkbox}>
      <input type="checkbox" {...props} />
      {rotulo}
    </label>
  )
}
