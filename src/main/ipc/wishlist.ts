import type { StatusOllama } from '../../agent/ollama'
import { recotar } from '../../agent/recotacao'
import { alertaDeQueda, cotacaoDefasada } from '../../core/cotacao/queda'
import type { EtapaDaCotacao } from '../../shared/progresso'
import { cotacaoParaSalvar, type Cotador } from '../cotador'
import type { RepositorioConfig } from '../db/repositories/config'
import type { RepositorioParcelados } from '../db/repositories/parcelados'
import type { RepositorioWishlist } from '../db/repositories/wishlist'
import { ErroParaUsuario } from '../erros'
import { SEM_PROGRESSO, type Handlers } from './index'

type CanaisWishlist =
  | 'wishlist:listar'
  | 'wishlist:salvar'
  | 'wishlist:excluir'
  | 'wishlist:cotar'
  | 'wishlist:historico'
  | 'wishlist:comprar'
  | 'wishlist:recotar'
  | 'config:obterAvisosDeCotacao'
  | 'config:definirAvisosDeCotacao'

interface Dependencias {
  wishlist: RepositorioWishlist
  parcelados: RepositorioParcelados
  config: RepositorioConfig
  cotar: Cotador
  // A re-cotação (T-25) não roda com o Ollama desligado.
  verificarOllama: () => Promise<StatusOllama>
  agora?: () => Date
  // Roda tudo numa transação do banco (desfaz tudo se algo lançar erro).
  transacao: <T>(fazer: () => T) => T
}

export function criarHandlersWishlist(dependencias: Dependencias): Pick<Handlers, CanaisWishlist> {
  const { wishlist, parcelados, config, cotar, verificarOllama, transacao, agora = () => new Date() } = dependencias

  // Cotação do item, pelo botão "Cotar" ou pela re-cotação: usa a especificação salva (D38).
  async function cotarItem(id: number, avisarProgresso: (etapa: EtapaDaCotacao) => void) {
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
  }

  function avisosDeCotacao() {
    return { diasParaRecotar: config.ler('diasParaRecotar'), quedaMinima: config.ler('quedaMinima') }
  }

  return {
    'wishlist:listar': ({ status }) => {
      const ultimas = wishlist.ultimasCotacoes()
      const anteriores = wishlist.cotacoesAnteriores()
      const { diasParaRecotar, quedaMinima } = avisosDeCotacao()
      const hoje = agora()
      return wishlist.listar(status ?? undefined).map((item) => {
        const ultimaCotacao = ultimas.get(item.id) ?? null
        // Avisos só valem para o que ainda se pensa em comprar.
        const desejado = item.status === 'desejado'
        return {
          item,
          ultimaCotacao,
          defasada: desejado && ultimaCotacao !== null && cotacaoDefasada(ultimaCotacao, hoje, diasParaRecotar),
          queda: desejado ? alertaDeQueda(anteriores.get(item.id) ?? null, ultimaCotacao, quedaMinima) : null,
        }
      })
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
    'wishlist:cotar': ({ id }, { avisarProgresso } = SEM_PROGRESSO) => cotarItem(id, avisarProgresso),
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
    // Só com clique (D44): os itens desejados defasados, do jeito da lista (prioridade primeiro).
    'wishlist:recotar': async (_entrada, { avisarProgresso } = SEM_PROGRESSO) => {
      const { diasParaRecotar, quedaMinima } = avisosDeCotacao()
      const ultimas = wishlist.ultimasCotacoes()
      const hoje = agora()
      const defasados = wishlist.listar('desejado').flatMap(({ id, item }) => {
        const ultima = ultimas.get(id)
        return ultima && cotacaoDefasada(ultima, hoje, diasParaRecotar) ? [{ id, item, ultima }] : []
      })
      return recotar(defasados, {
        verificarOllama,
        cotarItem: async (id) => (await cotarItem(id, avisarProgresso)).salva,
        ehErroDoItem: (erro): erro is Error => erro instanceof ErroParaUsuario,
        quedaMinima,
      })
    },
    'config:obterAvisosDeCotacao': () => avisosDeCotacao(),
    'config:definirAvisosDeCotacao': ({ diasParaRecotar, quedaMinima }) => {
      transacao(() => {
        config.gravar('diasParaRecotar', diasParaRecotar)
        config.gravar('quedaMinima', quedaMinima)
      })
      return avisosDeCotacao()
    },
  }
}
