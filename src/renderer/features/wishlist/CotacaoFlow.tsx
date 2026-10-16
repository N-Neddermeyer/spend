import { Check, Circle, LoaderCircle, Minus, Search, X, type LucideIcon } from 'lucide-react'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import layout from '../../ui/layout.module.css'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import { passosDoFluxo, type SituacaoDoPasso } from './fluxo'
import { AVISO_DE_CAPTCHA, semOfertasCompativeis } from './textos'
import type { CotacaoDoItem } from './useCotacaoDoItem'
import estilos from './WishlistPage.module.css'

// Lido pelo leitor de tela: o ícone é decorativo e o rótulo não muda entre as etapas.
const SITUACAO: Record<SituacaoDoPasso, string> = {
  feito: 'concluído',
  atual: 'em andamento',
  pendente: 'pendente',
  pulado: 'pulado',
  falhou: 'falhou',
}

const ICONE: Record<SituacaoDoPasso, LucideIcon> = {
  feito: Check,
  atual: LoaderCircle,
  pendente: Circle,
  pulado: Minus,
  falhou: X,
}

// Progresso → resultado da cotação do item (T-21). As perguntas, quando houver, ficam no
// AssistenteCotacao, que chama a cotação ao definir a busca.
export function CotacaoFlow({ cotacaoDoItem, onVerHistorico }: { cotacaoDoItem: CotacaoDoItem; onVerHistorico: () => void }) {
  const { fluxo, emAndamento } = cotacaoDoItem
  if (!fluxo) return null
  const { item, fase, cotacao, salva } = fluxo
  // A busca que o main usou; antes do resultado, a especificação do item (ou o nome).
  const consulta = cotacao?.produto ?? item.especificacao?.consulta ?? item.item
  const passos = passosDoFluxo(consulta, { fase, faseDoErro: fluxo.faseDoErro, modelo: cotacao?.modelo, encontradas: cotacao?.encontradas })

  return (
    <Card titulo={`Cotação de “${item.item}”`} tom="ciano" icone={Search}>
      <div className={layout.formulario}>
        <ol className={estilos.passos} aria-live="polite">
          {passos.map(({ rotulo, situacao }) => {
            const Icone = ICONE[situacao]
            return (
              <li key={rotulo} data-situacao={situacao} aria-current={situacao === 'atual' ? 'step' : undefined}>
                <Icone aria-hidden />
                {rotulo}
                <span className={layout.oculto}>: {SITUACAO[situacao]}</span>
              </li>
            )
          })}
        </ol>
        {fase === 'buscando' && <Aviso>{AVISO_DE_CAPTCHA}</Aviso>}
        <MensagemErro texto={fluxo.erro} />
        {cotacao && (
          <>
            {/* O aviso (ex.: busca reserva usada) vale com ou sem oferta válida. */}
            {cotacao.aviso && <Aviso>{cotacao.aviso}</Aviso>}
            <p>
              {salva
                ? 'Cotação salva no histórico do item.'
                : semOfertasCompativeis(cotacao.encontradas, cotacao.modelo !== null)}
            </p>
          </>
        )}
        {!emAndamento && (
          <div className={layout.acoes}>
            {salva && (
              <Button variante="discreto" onClick={onVerHistorico}>
                Ver histórico
              </Button>
            )}
            <Button variante="discreto" onClick={cotacaoDoItem.fechar}>
              Fechar
            </Button>
          </div>
        )}
      </div>
    </Card>
  )
}
