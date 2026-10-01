import type { ButtonHTMLAttributes } from 'react'
import estilos from './Button.module.css'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: 'primario' | 'discreto'
}

export function Button({ variante = 'primario', type = 'button', className, ...props }: ButtonProps) {
  return <button type={type} className={[estilos.botao, estilos[variante], className].filter(Boolean).join(' ')} {...props} />
}
