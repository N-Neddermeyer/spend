import type { ReactNode } from 'react'
import estilos from './Pagina.module.css'

interface PaginaProps {
  titulo: string
  children: ReactNode
}

export function Pagina({ titulo, children }: PaginaProps) {
  return (
    <>
      <h1 className={estilos.titulo}>{titulo}</h1>
      {children}
    </>
  )
}
