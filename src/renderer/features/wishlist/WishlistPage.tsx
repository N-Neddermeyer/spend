import { ShoppingBag } from 'lucide-react'
import { useState } from 'react'
import { formatarCompetencia } from '../../../core/competencia'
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
import { CotacaoRapida } from './CotacaoRapida'
import { ItemWishlistForm } from './ItemWishlistForm'
import { ResultadoCotacao } from './ResultadoCotacao'
import { ROTULO_PRIORIDADE, ROTULO_STATUS } from './rotulos'
import { AVISO_DE_CAPTCHA, BAIXA_CONFIANCA, semOfertasCompativeis } from './textos'
import { useAssistente } from './useAssistente'
import { useWishlist } from './useWishlist'
import estilos from './WishlistPage.module.css'

const TODOS = 'todos'

function detalhes(item: ItemWishlist): string {
  const partes = [`prioridade ${ROTULO_PRIORIDADE[item.prioridade].toLocaleLowerCase('pt-BR')}`]
  if (item.prazoDesejado) partes.push(`até ${formatarCompetencia(item.prazoDesejado)}`)
  if (item.status !== 'desejado') partes.push(ROTULO_STATUS[item.status].toLocaleLowerCase('pt-BR'))
  return partes.join(' · ')
}

function UltimaCotacao({ cotacao }: { cotacao: ItemComCotacao['ultimaCotacao'] }) {
  if (!cotacao) return <span className={layout.nota}>sem cotação</span>
  const maisBarata = cotacao.ofertas.find(({ preco }) => preco === cotacao.minimo)
  return (
    <span className={`${layout.nota} ${estilos.cotacaoDoItem}`}>
      média <Money centavos={cotacao.media} /> · a partir de <Money centavos={cotacao.minimo} />
      {maisBarata && ` (${maisBarata.loja})`} · {new Date(cotacao.consultadoEm).toLocaleDateString('pt-BR')}
      {cotacao.baixaConfianca && ` · ${BAIXA_CONFIANCA}`}
    </span>
  )
}

export default function WishlistPage() {
  const wishlist = useWishlist()
  const [editando, setEditando] = useState<ItemWishlist>()
  const [cotando, setCotando] = useState<number>()
  const [mensagens, setMensagens] = useState<Record<number, string>>({})
  const [erroLista, setErroLista] = useState<string>()
  const [cotacaoRapida, setCotacaoRapida] = useState<Cotacao>()
  // Busca definida pelo assistente: cota o item na hora com ela.
  const assistente = useAssistente((item) => void cotar(item))
  const ocupado = cotando !== undefined || assistente.aguardando

  function mensagem(id: number, texto: string | undefined) {
    setMensagens((atuais) => {
      const novas = { ...atuais }
      if (texto) novas[id] = texto
      else delete novas[id]
      return novas
    })
  }

  async function cotar({ id }: ItemWishlist) {
    setCotando(id)
    mensagem(id, undefined)
    try {
      const { cotacao, salva } = await wishlist.cotar(id)
      // O aviso (ex.: busca reserva usada) vale com ou sem oferta compatível.
      const partes = [cotacao.aviso, salva ? null : semOfertasCompativeis(cotacao.encontradas, cotacao.modelo !== null)].filter(Boolean)
      mensagem(id, partes.join(' ') || undefined)
    } catch (falha) {
      mensagem(id, mensagemDeErro(falha))
    } finally {
      setCotando(undefined)
    }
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

  function filtrar(valor: string) {
    const status = (STATUS_WISHLIST as readonly string[]).includes(valor) ? (valor as StatusWishlist) : null
    wishlist.setStatus(status)
  }

  return (
    <Pagina titulo="Wishlist">
      <MensagemErro texto={wishlist.erro} />
      <div className={estilos.grade}>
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
          {cotando !== undefined && <Aviso>{AVISO_DE_CAPTCHA}</Aviso>}
          {wishlist.carregado && wishlist.itens.length === 0 ? (
            <Aviso>Nenhum item aqui. Adicione o que você pensa em comprar.</Aviso>
          ) : (
            <ul className={`${layout.lista} ${estilos.itens}`}>
              {wishlist.itens.map(({ item, ultimaCotacao }) => (
                <li key={item.id} className={item.status === 'desejado' ? undefined : layout.suave}>
                  <span>
                    {item.item}
                    <span className={layout.nota}>{detalhes(item)}</span>
                    <UltimaCotacao cotacao={ultimaCotacao} />
                    {mensagens[item.id] && <span className={`${layout.nota} ${estilos.mensagemDoItem}`}>{mensagens[item.id]}</span>}
                  </span>
                  <span className={estilos.acoesLinha}>
                    {item.status === 'desejado' && (
                      <>
                        <Button variante="discreto" disabled={ocupado} onClick={() => void assistente.iniciar(item)}>
                          Refinar
                        </Button>
                        <Button variante="discreto" disabled={ocupado} onClick={() => void cotar(item)}>
                          {cotando === item.id ? 'Cotando…' : 'Cotar'}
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

        <div className={estilos.coluna}>
          <AssistenteCotacao assistente={assistente} />
          <Card titulo={editando ? `Editar “${editando.item}”` : 'Novo item'}>
            <ItemWishlistForm
              key={editando?.id ?? 'novo'}
              item={editando}
              onSalvar={wishlist.salvar}
              onCancelar={editando ? () => setEditando(undefined) : undefined}
            />
          </Card>
          <CotacaoRapida onResultado={setCotacaoRapida} />
        </div>
      </div>
      {cotacaoRapida && <ResultadoCotacao cotacao={cotacaoRapida} />}
    </Pagina>
  )
}
