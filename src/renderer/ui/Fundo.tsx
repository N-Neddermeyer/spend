import estilos from './Fundo.module.css'

// Traços do arvore-simbolo.svg (raiz do projeto), redesenhados com as cores dos tokens.
const TRACOS_ARVORE = [
  'M50 94V16',
  'M42 24L50 32L58 24',
  'M29 33L50 54L71 33',
  'M36 40V30M64 40V30',
  'M44 48H36M56 48H64',
  'M18 48L50 80L82 48',
  'M30 60H16M70 60H84',
  'M40 70V59M60 70V59',
]

// Camada decorativa fixa atrás do app, sem interação.
export function Fundo() {
  return (
    <div className={estilos.fundo} aria-hidden>
      <div className={estilos.arvore}>
        <svg viewBox="0 0 100 100" className={estilos.simbolo}>
          <rect width="100" height="100" className={estilos.quadro} />
          {TRACOS_ARVORE.map((traco) => (
            <path key={traco} d={traco} className={estilos.traco} />
          ))}
        </svg>
      </div>
    </div>
  )
}
