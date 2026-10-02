import estilos from './Cubo.module.css'

interface CuboProps {
  className?: string
  tom?: 'escuro' | 'destaque'
}

// Cubo isométrico chapado: três faces em tons da paleta, sem gradiente nem sombra.
export function Cubo({ className, tom = 'escuro' }: CuboProps) {
  return (
    <svg viewBox="0 0 100 100" className={[estilos.cubo, estilos[tom], className].filter(Boolean).join(' ')} aria-hidden>
      <polygon className={estilos.topo} points="50,4 92,28 50,52 8,28" />
      <polygon className={estilos.esquerda} points="8,28 50,52 50,96 8,72" />
      <polygon className={estilos.direita} points="50,52 92,28 92,72 50,96" />
    </svg>
  )
}
