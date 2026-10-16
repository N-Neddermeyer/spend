import { ExternalLink } from 'lucide-react'
import type { Oferta } from '../../../shared/schemas/cotacao'
import layout from '../../ui/layout.module.css'
import { Money } from '../../ui/Money'
import estilos from './WishlistPage.module.css'

// De onde veio cada preço (T-21). O link abre no navegador do sistema (main/links.ts); nas
// ofertas do Google, é a página da busca no Shopping.
function Loja({ oferta }: { oferta: Oferta }) {
  if (!oferta.url) return <span className={layout.nota}>{oferta.loja}</span>
  return (
    <a className={`${layout.nota} ${estilos.link}`} href={oferta.url} target="_blank" rel="noreferrer" title="Abrir no navegador">
      {oferta.loja}
      <ExternalLink aria-hidden />
      <span className={layout.oculto}> (abre no navegador)</span>
    </a>
  )
}

export function ListaDeOfertas({ ofertas }: { ofertas: Oferta[] }) {
  return (
    <ul className={`${layout.lista} ${estilos.ofertas}`}>
      {ofertas.map((oferta) => (
        <li key={`${oferta.loja}|${oferta.titulo}|${oferta.preco}`}>
          <span>
            {oferta.titulo}
            <Loja oferta={oferta} />
          </span>
          <Money centavos={oferta.preco} />
        </li>
      ))}
    </ul>
  )
}
