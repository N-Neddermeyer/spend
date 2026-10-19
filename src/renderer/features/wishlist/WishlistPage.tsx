import { ShoppingBag } from 'lucide-react'
import { useState } from 'react'
import { formatarCompetencia } from '../../../core/competencia'
import type { Entrada } from '../../../shared/ipc'
import type { Cotacao } from '../../../shared/schemas/cotacao'
import { STATUS_WISHLIST, type ItemComCotacao, type ItemWishlist, type StatusWishlist } from '../../../shared/schemas/wishlist'
import { mensagemDeErro } from '../../app/api'
import { BotaoExcluir } from '../../ui/BotaoExcluir'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import layout from '../../ui/layout.module.css'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import { Money } from '../../ui/Money'
import { Pagina } from '../../ui/Pagina'
import { Select } from '../../ui/Select'
import { AssistenteCotacao } from './AssistenteCotacao'
import { CotacaoFlow } from './CotacaoFlow'
import { CotacaoRapida } from './CotacaoRapida'
import { HistoricoCotacoes } from './HistoricoCotacoes'
import { ItemWishlistForm } from './ItemWishlistForm'
import { MarcarCompradoDialog } from './MarcarCompradoDialog'
import { ResultadoCotacao } from './ResultadoCotacao'
import { SimulacaoCompra } from './SimulacaoCompra'
import { ROTULO_PRIORIDADE, ROTULO_STATUS } from './rotulos'
import { BAIXA_CONFIANCA } from './textos'
import { useAssistente } from './useAssistente'
import { useCotacaoDoItem } from './useCotacaoDoItem'
import { useWishlist } from './useWishlist'
import estilos from './WishlistPage.module.css'

const TODOS = 'todos'

function detalhes(item: ItemWishlist): string {
  const partes = [`prioridade ${ROTULO_PRIORIDADE[item.prioridade].toLocaleLowerCase('pt-BR')}`]
  if (item.prazoDesejado) partes.push(`até ${formatarCompetencia(item.prazoDesejado)}`)
  if (item.status !== 'desejado') partes.push(ROTULO_STATUS[item.status].toLocaleLowerCase('pt-BR'))
  return partes.join(' · ')
}

function UltimaCotacao({ cotacao, onVerHistorico }: { cotacao: ItemComCotacao['ultimaCotacao']; onVerHistorico: () => void }) {
  if (!cotacao) return <span className={layout.nota}>sem cotação</span>
  const maisBarata = cotacao.ofertas.find(({ preco }) => preco === cotacao.minimo)
  return (
    <span className={`${layout.nota} ${estilos.cotacaoDoItem}`}>
      média <Money centavos={cotacao.media} /> · a partir de <Money centavos={cotacao.minimo} />
      {maisBarata && ` (${maisBarata.loja})`} · {new Date(cotacao.consultadoEm).toLocaleDateString('pt-BR')}
      {cotacao.baixaConfianca && ` · ${BAIXA_CONFIANCA}`} ·{' '}
      <button type="button" className={estilos.linkBotao} onClick={onVerHistorico}>
        histórico
      </button>
    </span>
  )
}

export default function WishlistPage() {
  const wishlist = useWishlist()
  const [editando, setEditando] = useState<ItemWishlist>()
  const [erroLista, setErroLista] = useState<string>()
  // Resultado na parte de baixo: o da última cotação, rápida ou do item.
  const [resultado, setResultado] = useState<Cotacao>()
  const [historicoDe, setHistoricoDe] = useState<number>()
  // Um card por vez na direita: comprar ou simular ("Posso comprar?", T-23).
  const [comprandoId, setComprandoId] = useState<number>()
  const [simulandoId, setSimulandoId] = useState<number>()
  const [comprado, setComprado] = useState<string>()
  const [cotacaoRapidaEmAndamento, setCotacaoRapidaEmAndamento] = useState(false)
  const cotacaoDoItem = useCotacaoDoItem(wishlist.cotar, setResultado)
  // Busca definida pelo assistente: cota o item na hora com ela.
  const assistente = useAssistente((item, consulta) => void cotar({ ...item, especificacao: { consulta } }))
  // Uma cotação por vez: a busca usa uma única janela oculta do Google e o resultado é um só.
  const ocupado = cotacaoDoItem.emAndamento || assistente.aguardando || cotacaoRapidaEmAndamento
  const itemDoHistorico = wishlist.itens.find(({ item }) => item.id === historicoDe)
  const itemComprando = wishlist.itens.find(({ item }) => item.id === comprandoId && item.status === 'desejado')
  const itemSimulando = wishlist.itens.find(({ item }) => item.id === simulandoId && item.status === 'desejado')

  function cotar(item: ItemWishlist) {
    setResultado(undefined)
    return cotacaoDoItem.iniciar(item)
  }

  async function excluir(id: number) {
    if (editando?.id === id) setEditando(undefined)
    try {
      await wishlist.excluir(id)
      setErroLista(undefined)
    } catch (falha) {
      setErroLista(mensagemDeErro(falha))
    }
  }

  async function comprar(compra: Entrada<'wishlist:comprar'>) {
    const { item, parcelado } = await wishlist.comprar(compra)
    if (editando?.id === compra.id) setEditando(undefined)
    setComprandoId(undefined)
    const comoEntrou = parcelado.numParcelas === 1 ? 'entrou nos parcelados como 1× (à vista)' : `entrou nos parcelados em ${parcelado.numParcelas}×`
    setComprado(`“${item.item}” ${comoEntrou} e saiu dos desejados.`)
  }

  function filtrar(valor: string) {
    const status = (STATUS_WISHLIST as readonly string[]).includes(valor) ? (valor as StatusWishlist) : null
    wishlist.setStatus(status)
  }

  return (
    <Pagina titulo="Wishlist">
      <MensagemErro texto={wishlist.erro} />
      <div className={estilos.grade}>
        {/* Esquerda: os itens e o que se faz com eles (cotação, resultado, histórico). */}
        <div className={estilos.coluna}>
          <Card titulo="Itens desejados" tom="violeta" icone={ShoppingBag}>
            <div className={estilos.filtro}>
              <Select rotulo="Mostrar" value={wishlist.status ?? TODOS} onChange={(evento) => filtrar(evento.target.value)}>
                <option value={TODOS}>Todos</option>
                {STATUS_WISHLIST.map((status) => (
                  <option key={status} value={status}>
                    {ROTULO_STATUS[status]}
                  </option>
                ))}
              </Select>
            </div>
            <MensagemErro texto={erroLista} />
            {comprado && <Aviso>{comprado}</Aviso>}
            {wishlist.carregado && wishlist.itens.length === 0 ? (
              <Aviso>Nenhum item aqui. Adicione o que você pensa em comprar.</Aviso>
            ) : (
              <ul className={`${layout.lista} ${estilos.itens}`}>
                {wishlist.itens.map(({ item, ultimaCotacao }) => (
                  <li key={item.id} className={item.status === 'desejado' ? undefined : layout.suave}>
                    <span>
                      {item.item}
                      <span className={layout.nota}>{detalhes(item)}</span>
                      <UltimaCotacao cotacao={ultimaCotacao} onVerHistorico={() => setHistoricoDe(item.id)} />
                    </span>
                    <span className={estilos.acoesLinha}>
                      {item.status === 'desejado' && (
                        <>
                          <Button variante="discreto" disabled={ocupado} onClick={() => void assistente.iniciar(item)}>
                            Refinar
                          </Button>
                          <Button variante="discreto" disabled={ocupado} onClick={() => void cotar(item)}>
                            {cotacaoDoItem.emAndamento && cotacaoDoItem.fluxo?.item.id === item.id ? 'Cotando…' : 'Cotar'}
                          </Button>
                          <Button
                            variante="discreto"
                            onClick={() => {
                              setComprado(undefined)
                              setComprandoId(undefined)
                              setSimulandoId(item.id)
                            }}
                          >
                            Posso comprar?
                          </Button>
                          <Button
                            variante="discreto"
                            onClick={() => {
                              setComprado(undefined)
                              setSimulandoId(undefined)
                              setComprandoId(item.id)
                            }}
                          >
                            Comprei
                          </Button>
                        </>
                      )}
                      {item.status !== 'comprado' && (
                        <Button variante="discreto" onClick={() => setEditando(item)}>
                          Editar
                        </Button>
                      )}
                      <BotaoExcluir onConfirmar={() => void excluir(item.id)} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <CotacaoFlow
            cotacaoDoItem={cotacaoDoItem}
            onVerHistorico={() => cotacaoDoItem.fluxo && setHistoricoDe(cotacaoDoItem.fluxo.item.id)}
          />
          {/* Histórico antes do resultado: a lista de ofertas do resultado é longa. */}
          {itemDoHistorico && (
            <HistoricoCotacoes
              key={itemDoHistorico.item.id}
              item={itemDoHistorico.item}
              versao={itemDoHistorico.ultimaCotacao?.consultadoEm ?? null}
              onFechar={() => setHistoricoDe(undefined)}
            />
          )}
          {resultado && <ResultadoCotacao cotacao={resultado} />}
        </div>

        {/* Direita: compra ou simulação, assistente e cadastros. */}
        <div className={estilos.coluna}>
          {itemSimulando && (
            <SimulacaoCompra key={itemSimulando.item.id} item={itemSimulando} onFechar={() => setSimulandoId(undefined)} />
          )}
          {itemComprando && (
            <MarcarCompradoDialog
              key={itemComprando.item.id}
              item={itemComprando}
              onComprar={comprar}
              onCancelar={() => setComprandoId(undefined)}
            />
          )}
          <AssistenteCotacao assistente={assistente} bloqueado={cotacaoDoItem.emAndamento || cotacaoRapidaEmAndamento} />
          <Card titulo={editando ? `Editar “${editando.item}”` : 'Novo item'}>
            <ItemWishlistForm
              key={editando?.id ?? 'novo'}
              item={editando}
              onSalvar={wishlist.salvar}
              onCancelar={editando ? () => setEditando(undefined) : undefined}
            />
          </Card>
          <CotacaoRapida
            onResultado={setResultado}
            bloqueado={cotacaoDoItem.emAndamento || assistente.aguardando}
            onPesquisando={setCotacaoRapidaEmAndamento}
          />
        </div>
      </div>
    </Pagina>
  )
}
