import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import estilos from './Card.module.css'
import type { Tom } from './tom'

interface CardProps {
  titulo?: string
  // Com tom, o card ganha a faixa superior e o ícone nessa cor.
  tom?: Tom
  icone?: LucideIcon
  children: ReactNode
}

export function Card({ titulo, tom, icone: Icone, children }: CardProps) {
  return (
    <section className={estilos.card} data-tom={tom}>
      {titulo && (
        <h2 className={estilos.titulo}>
          {Icone && (
            <span className={estilos.chip}>
              <Icone aria-hidden />
            </span>
          )}
          {titulo}
        </h2>
      )}
      {children}
    </section>
  )
}
