import { alertaDeQueda } from '../core/cotacao/queda'
import type { CotacaoSalva, ResultadoRecotacao } from '../shared/schemas/wishlist'
import type { StatusOllama } from './ollama'

export interface ItemParaRecotar {
  id: number
  item: string
  ultima: CotacaoSalva
}

export interface DependenciasDaRecotacao {
  verificarOllama: () => Promise<StatusOllama>
  // Mesma cotação do botão "Cotar" (com a especificação salva); null quando nenhuma oferta valeu.
  cotarItem: (id: number) => Promise<CotacaoSalva | null>
  // Erro do próprio item (sem ofertas, item mudou de situação): registra e segue para o próximo.
  ehErroDoItem: (erro: unknown) => erro is Error
  quedaMinima: number
}

// Re-cotação sob demanda (T-25, D44): nada roda com o Ollama desligado; um item por vez,
// porque a busca usa uma única janela oculta do Google.
export async function recotar(itens: ItemParaRecotar[], dependencias: DependenciasDaRecotacao): Promise<ResultadoRecotacao> {
  const { verificarOllama, cotarItem, ehErroDoItem, quedaMinima } = dependencias
  if (itens.length === 0) return { tipo: 'ok', itens: [] }
  const status = await verificarOllama()
  if (!status.ok) return { tipo: 'sem-ollama', motivo: status.motivo }

  const resultado: Extract<ResultadoRecotacao, { tipo: 'ok' }>['itens'] = []
  for (const { id, item, ultima } of itens) {
    try {
      const salva = await cotarItem(id)
      resultado.push({ id, item, salva, erro: null, queda: alertaDeQueda(ultima, salva, quedaMinima) })
    } catch (erro) {
      if (!ehErroDoItem(erro)) throw erro
      resultado.push({ id, item, salva: null, erro: erro.message, queda: null })
    }
  }
  return { tipo: 'ok', itens: resultado }
}
