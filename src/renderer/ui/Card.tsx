import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import estilos from './Card.module.css'
import type { Tom } from './tom'

interface CardProps {
  titulo?: string
  // Com tom, o card ganha a faixa superior e o ícone nessa cor.
  tom?: Tom
  icone?: LucideIcon
  // Botão no canto superior direito (ex.: engrenagem); aparece com o mouse ou o foco no card,
  // ou sempre com `acaoVisivel`.
  acao?: ReactNode
  acaoVisivel?: boolean
  children: ReactNode
}

export function Card({ titulo, tom, icone: Icone, acao, acaoVisivel, children }: CardProps) {
  return (
    <section className={estilos.card} data-tom={tom}>
      {acao && (
        <div className={estilos.acao} data-visivel={acaoVisivel || undefined}>
          {acao}
        </div>
      )}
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
