import type { ReactNode } from 'react'
import estilos from './Card.module.css'

interface CardProps {
  titulo?: string
  children: ReactNode
}

export function Card({ titulo, children }: CardProps) {
  return (
    <section className={estilos.card}>
      {titulo && <h2 className={estilos.titulo}>{titulo}</h2>}
      {children}
    </section>
  )
}
