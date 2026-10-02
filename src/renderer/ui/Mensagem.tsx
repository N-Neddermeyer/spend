import type { ReactNode } from 'react'
import estilos from './Mensagem.module.css'

export function MensagemErro({ texto }: { texto?: string | null }) {
  if (!texto) return null
  return (
    <p role="alert" className={estilos.erro}>
      {texto}
    </p>
  )
}

export function Aviso({ children }: { children: ReactNode }) {
  return <p className={estilos.aviso}>{children}</p>
}
