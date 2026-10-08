import { Calculator, Tag } from 'lucide-react'
import type { Cotacao } from '../../../shared/schemas/cotacao'
import { Card } from '../../ui/Card'
import layout from '../../ui/layout.module.css'
import { Aviso } from '../../ui/Mensagem'
import { Money } from '../../ui/Money'
import estilos from './WishlistPage.module.css'

const NOME_DA_FONTE: Record<Cotacao['fonte'], string> = {
  google: 'Google Shopping',
  apify: 'Google Shopping via Apify (reserva)',
}

export function ResultadoCotacao({ cotacao }: { cotacao: Cotacao }) {
  const { produto, ofertas, encontradas, media, maisBarata } = cotacao
  const origem = `Fonte: ${NOME_DA_FONTE[cotacao.fonte]}.${cotacao.aviso ? ` ${cotacao.aviso}` : ''}`

  if (!media || !maisBarata)
    return (
      <div className={estilos.bloco}>
        <Card titulo={`Cotação de “${produto}”`}>
          <Aviso>
            {encontradas === 0
              ? 'Nenhuma oferta encontrada.'
              : `Nenhuma das ${encontradas} ofertas encontradas tem todos os termos buscados. Tente um nome mais curto ou sem detalhes.`}
          </Aviso>
          <span className={layout.nota}>{origem}</span>
        </Card>
      </div>
    )

  return (
    <>
      <div className={`${estilos.bloco} ${estilos.resumo}`}>
        <Card titulo="Preço médio" tom="ciano" icone={Calculator}>
          <p className={layout.total}>
            <Money centavos={media} />
          </p>
          <span className={layout.nota}>
            média de {ofertas.length} {ofertas.length === 1 ? 'oferta' : 'ofertas'} com todos os termos de “{produto}”
            ({encontradas} encontradas)
          </span>
        </Card>
        <Card titulo="Mais barata" tom="menta" icone={Tag}>
          <p className={layout.total}>
            <Money centavos={maisBarata.preco} />
          </p>
          <span className={layout.nota}>{maisBarata.loja}</span>
        </Card>
      </div>
      <div className={estilos.bloco}>
        <Card titulo="Ofertas consideradas">
          <ul className={`${layout.lista} ${estilos.ofertas}`}>
            {ofertas.map((oferta) => (
              <li key={`${oferta.loja}|${oferta.titulo}|${oferta.preco}`}>
                <span>
                  {oferta.titulo}
                  <span className={layout.nota}>{oferta.loja}</span>
                </span>
                <Money centavos={oferta.preco} />
              </li>
            ))}
          </ul>
          <span className={`${layout.nota} ${estilos.fonte}`}>{origem}</span>
        </Card>
      </div>
    </>
  )
}
