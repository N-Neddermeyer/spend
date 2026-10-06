import estilos from './Logo.module.css'

// Carteira de assets/carteira.svg usada como máscara: a cor vem dos tokens, não do arquivo.
// O mesmo SVG gera o ícone do instalador (scripts/gerar-icone.mjs).
export function Logo() {
  return (
    <span className={estilos.logo} role="img" aria-label="SPEND">
      <span className={estilos.carteira} />
    </span>
  )
}
