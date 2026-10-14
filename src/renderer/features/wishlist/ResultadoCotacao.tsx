import { Calculator, Tag } from 'lucide-react'
import type { Cotacao } from '../../../shared/schemas/cotacao'
import { Card } from '../../ui/Card'
import layout from '../../ui/layout.module.css'
import { Aviso } from '../../ui/Mensagem'
import { Money } from '../../ui/Money'
import { BAIXA_CONFIANCA, foraDaCurva, semOfertasCompativeis } from './textos'
import estilos from './WishlistPage.module.css'

const NOME_DA_FONTE: Record<Cotacao['fonte'], string> = {
  google: 'Google Shopping',
  apify: 'Google Shopping via Apify (reserva)',
}

export function ResultadoCotacao({ cotacao }: { cotacao: Cotacao }) {
  const { produto, ofertas, encontradas, media, maisBarata, modelo } = cotacao
  const origem = `Fonte: ${NOME_DA_FONTE[cotacao.fonte]}.${cotacao.aviso ? ` ${cotacao.aviso}` : ''}`
  const criterio = modelo ? `conferidas pelo assistente (${modelo}) para “${produto}”` : `com todos os termos de “${produto}”`

  if (!media || !maisBarata)
    return (
      <div className={estilos.bloco}>
        <Card titulo={`Cotação de “${produto}”`}>
          <Aviso>
            {semOfertasCompativeis(encontradas, modelo !== null)}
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
            média de {ofertas.length} {ofertas.length === 1 ? 'oferta' : 'ofertas'} {criterio} ({encontradas} encontradas)
            {cotacao.foraDaCurva.length > 0 && `; ${foraDaCurva(cotacao.foraDaCurva.length)}`}
          </span>
          {cotacao.baixaConfianca && <Aviso>Cotação com {BAIXA_CONFIANCA}.</Aviso>}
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
