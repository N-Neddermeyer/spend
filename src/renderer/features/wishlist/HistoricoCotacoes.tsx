import { History } from 'lucide-react'
import { useCallback } from 'react'
import { mesmaBusca, variacaoDaMediana } from '../../../core/cotacao/queda'
import { formatarPontosBase } from '../../../core/percentual'
import type { CotacaoSalva, ItemWishlist } from '../../../shared/schemas/wishlist'
import { chamar } from '../../app/api'
import { useCarregar } from '../../app/useCarregar'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import layout from '../../ui/layout.module.css'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import { Money } from '../../ui/Money'
import { ListaDeOfertas } from './ListaDeOfertas'
import { BAIXA_CONFIANCA } from './textos'
import estilos from './WishlistPage.module.css'

const DATA_E_HORA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

// Variação da mediana contra a cotação anterior com a mesma busca (T-25); a queda fica em destaque.
function Variacao({ cotacao, anterior }: { cotacao: CotacaoSalva; anterior: CotacaoSalva | undefined }) {
  if (!anterior) return null
  if (!mesmaBusca(anterior, cotacao)) return <> · busca diferente da anterior</>
  const variacao = variacaoDaMediana(anterior, cotacao)
  if (variacao === 0) return <> · mediana igual à anterior</>
  const texto = `${formatarPontosBase(Math.abs(variacao))} ${variacao < 0 ? 'abaixo' : 'acima'} da anterior`
  return <> · {variacao < 0 ? <strong className={estilos.queda}>{texto}</strong> : texto}</>
}

function Entrada({ cotacao, anterior }: { cotacao: CotacaoSalva; anterior: CotacaoSalva | undefined }) {
  const quantas = `${cotacao.ofertas.length} ${cotacao.ofertas.length === 1 ? 'oferta' : 'ofertas'}`
  const criterio = cotacao.modelo ? `conferidas por ${cotacao.modelo}` : 'com todos os termos'
  return (
    <li>
      <span>
        <strong>{DATA_E_HORA.format(new Date(cotacao.consultadoEm))}</strong> · média <Money centavos={cotacao.media} /> · mediana{' '}
        <Money centavos={cotacao.mediana} />
        <Variacao cotacao={cotacao} anterior={anterior} />
      </span>
      <span className={layout.nota}>
        de <Money centavos={cotacao.minimo} /> a <Money centavos={cotacao.maximo} /> · {quantas} {criterio} · busca “{cotacao.consulta}”
        {cotacao.baixaConfianca && ` · ${BAIXA_CONFIANCA}`}
      </span>
      <details className={estilos.detalhes}>
        <summary>Ver as ofertas</summary>
        <ListaDeOfertas ofertas={cotacao.ofertas} />
      </details>
    </li>
  )
}

// Histórico de cotações do item (RF-09), da mais recente para a mais antiga (ordem do main).
// `versao` muda quando o item ganha cotação nova, e a lista é recarregada.
export function HistoricoCotacoes({ item, versao, onFechar }: { item: ItemWishlist; versao: string | null; onFechar: () => void }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `versao` só serve para recarregar.
  const carregar = useCallback(() => chamar('wishlist:historico', { id: item.id }), [item.id, versao])
  const { dados, erro } = useCarregar(carregar)

  return (
    <Card titulo={`Histórico de “${item.item}”`} tom="ceu" icone={History}>
      <div className={layout.formulario}>
        <MensagemErro texto={erro} />
        {dados?.length === 0 && <Aviso>Nenhuma cotação salva ainda.</Aviso>}
        {dados && dados.length > 0 && (
          <ol className={`${layout.lista} ${estilos.historico}`}>
            {dados.map((cotacao, indice) => (
              <Entrada key={cotacao.id} cotacao={cotacao} anterior={dados[indice + 1]} />
            ))}
          </ol>
        )}
        <div className={layout.acoes}>
          <Button variante="discreto" onClick={onFechar}>
            Fechar
          </Button>
        </div>
      </div>
    </Card>
  )
}
