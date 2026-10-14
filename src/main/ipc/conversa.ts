import { ConversaInexistente, ConversaOcupada, type criarConversas } from '../../agent/conversas'
import { ErroOllama, type ClienteOllama } from '../../agent/ollama'
import { PRODUTO_MAXIMO } from '../../shared/schemas/cotacao'
import type { PassoAgente } from '../../shared/schemas/agente'
import type { RepositorioWishlist } from '../db/repositories/wishlist'
import { ErroParaUsuario } from '../erros'
import type { Handlers } from './index'

type CanaisConversa = 'agente:iniciar' | 'agente:responder'

interface Dependencias {
  wishlist: RepositorioWishlist
  conversas: ReturnType<typeof criarConversas>
  // Montado a cada uso (clienteOllamaAtual): chave e modelo trocados valem na hora.
  cliente: () => ClienteOllama
}

const EXPIRADA = 'Esta conversa já terminou ou expirou. Comece de novo.'
const MAXIMO_DE_VINCULOS = 100

// Erros previstos do agente chegam ao usuário com a mensagem; os demais viram mensagem genérica no IPC.
async function traduzirErros<T>(acao: () => Promise<T>): Promise<T> {
  try {
    return await acao()
  } catch (erro) {
    if (erro instanceof ErroOllama || erro instanceof ConversaInexistente || erro instanceof ConversaOcupada)
      throw new ErroParaUsuario(erro.message)
    throw erro
  }
}

// A consulta final vira a especificação do item (D36), usada nas próximas cotações dele.
function consultaDoPasso(passo: PassoAgente): string {
  return passo.texto.slice(0, PRODUTO_MAXIMO).trim()
}

export function criarHandlersConversa({ wishlist, conversas, cliente }: Dependencias): Pick<Handlers, CanaisConversa> {
  // Qual item cada conversa refina; a conversa em si (e o limite de perguntas) fica em `conversas`.
  const itemDaConversa = new Map<string, number>()

  // O item pode ter mudado (ou sumido) durante a conversa: só grava se ainda é desejado.
  function concluir(wishlistId: number, passo: PassoAgente): void {
    if (wishlist.obter(wishlistId).status !== 'desejado')
      throw new ErroParaUsuario('O item mudou de situação durante a conversa; a busca não foi gravada.')
    wishlist.definirEspecificacao(wishlistId, { consulta: consultaDoPasso(passo) })
  }

  return {
    'agente:iniciar': async ({ wishlistId }) => {
      const item = wishlist.obter(wishlistId)
      if (item.status !== 'desejado') throw new ErroParaUsuario('Só itens desejados podem ser refinados.')
      const { id, passo } = await traduzirErros(() => conversas.iniciar(cliente(), item.item))
      if (passo.tipo === 'consulta') concluir(wishlistId, passo)
      else {
        if (itemDaConversa.size >= MAXIMO_DE_VINCULOS) itemDaConversa.delete(itemDaConversa.keys().next().value ?? '')
        itemDaConversa.set(id, wishlistId)
      }
      return { conversaId: id, passo }
    },
    'agente:responder': async ({ conversaId, resposta }) => {
      const wishlistId = itemDaConversa.get(conversaId)
      if (wishlistId === undefined) throw new ErroParaUsuario(EXPIRADA)
      const { passo } = await traduzirErros(() => conversas.responder(cliente(), conversaId, resposta)).catch((erro: unknown) => {
        // Conversa expirada no main (limite de abertas): o vínculo com o item também sai.
        if (erro instanceof ErroParaUsuario && erro.message === EXPIRADA) itemDaConversa.delete(conversaId)
        throw erro
      })
      if (passo.tipo === 'consulta') {
        itemDaConversa.delete(conversaId)
        concluir(wishlistId, passo)
      }
      return { passo }
    },
  }
}
