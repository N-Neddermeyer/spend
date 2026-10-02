import type { ReactNode } from 'react'
import { Cubo } from './Cubo'
import estilos from './Pagina.module.css'

interface PaginaProps {
  titulo: string
  children: ReactNode
}

export function Pagina({ titulo, children }: PaginaProps) {
  return (
    <>
      <header className={estilos.cabecalho}>
        <Cubo className={estilos.cubo} tom="destaque" />
        <h1 className={estilos.titulo}>{titulo}</h1>
      </header>
      {children}
    </>
  )
}
