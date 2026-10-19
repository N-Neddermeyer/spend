import { cotacaoParaSalvar, type Cotador } from '../cotador'
import type { RepositorioParcelados } from '../db/repositories/parcelados'
import type { RepositorioWishlist } from '../db/repositories/wishlist'
import { ErroParaUsuario } from '../erros'
import { SEM_PROGRESSO, type Handlers } from './index'

type CanaisWishlist = 'wishlist:listar' | 'wishlist:salvar' | 'wishlist:excluir' | 'wishlist:cotar' | 'wishlist:historico' | 'wishlist:comprar'

interface Dependencias {
  wishlist: RepositorioWishlist
  parcelados: RepositorioParcelados
  cotar: Cotador
  // Roda tudo numa transação do banco (desfaz tudo se algo lançar erro).
  transacao: <T>(fazer: () => T) => T
}

export function criarHandlersWishlist({ wishlist, parcelados, cotar, transacao }: Dependencias): Pick<Handlers, CanaisWishlist> {
  return {
    'wishlist:listar': ({ status }) => {
      const ultimas = wishlist.ultimasCotacoes()
      return wishlist.listar(status ?? undefined).map((item) => ({ item, ultimaCotacao: ultimas.get(item.id) ?? null }))
    },
    'wishlist:salvar': ({ id, ...dados }) => {
      if (id === undefined) return wishlist.criar(dados)
      const atual = wishlist.obter(id)
      // "Comprado" só muda pelo fluxo de compra (T-22), que também ajusta o parcelado.
      if (atual.status === 'comprado') throw new ErroParaUsuario('Item já comprado não pode ser editado.')
      // A especificação vem do agente, não do formulário: a edição mantém a gravada.
      return wishlist.editar(id, { ...dados, especificacao: atual.especificacao })
    },
    'wishlist:excluir': ({ id }) => {
      wishlist.excluir(id)
      return {}
    },
    'wishlist:cotar': async ({ id }, { avisarProgresso } = SEM_PROGRESSO) => {
      const item = wishlist.obter(id)
      // Histórico de preço só interessa enquanto o item é desejado.
      if (item.status !== 'desejado') throw new ErroParaUsuario('Só itens desejados podem ser cotados.')
      // O assistente confere as ofertas contra a especificação (T-20).
      const cotacao = await cotar(item.especificacao?.consulta ?? item.item, { conferir: true, aoAvancar: avisarProgresso })
      const paraSalvar = cotacaoParaSalvar(cotacao)
      if (paraSalvar) avisarProgresso('salvando')
      // O item pode ter mudado durante a busca (até ~1 min): só entra no histórico se ainda é desejado.
      if (paraSalvar && wishlist.obter(id).status !== 'desejado')
        throw new ErroParaUsuario('O item mudou de situação durante a cotação; ela não foi gravada.')
      return { cotacao, salva: paraSalvar ? wishlist.registrarCotacao(id, paraSalvar) : null }
    },
    'wishlist:historico': ({ id }) => {
      wishlist.obter(id)
      return wishlist.cotacoesDoItem(id)
    },
    // O item comprado vira parcelado (CLAUDE.md); à vista chega como 1× (D7).
    'wishlist:comprar': ({ id, ...pagamento }) =>
      transacao(() => {
        const item = wishlist.marcarComprado(id)
        const parcelado = parcelados.criar({ descricao: item.item, ...pagamento, origemWishlistId: id, quitadoEm: null })
        return { item, parcelado }
      }),
  }
}
