import { conferirOfertas, MAXIMO_DE_CANDIDATAS } from '../agent/etapas/extracao'
import { ErroOllama, type ClienteOllama } from '../agent/ollama'
import { SemOfertas, type ResultadoComAviso } from '../agent/search/buscar-ofertas'
import { resumirAceitas, resumirCotacao, semRepetidas } from '../core/cotacao/cotacao'
import type { Cotacao } from '../shared/schemas/cotacao'
import type { NovaCotacaoSalva } from '../shared/schemas/wishlist'
import type { Segredo } from './cofre'
import { ErroParaUsuario } from './erros'

export interface DependenciasDoCotador {
  tokenApify: Segredo
  buscar: (termo: string, tokenApify: string | null) => Promise<ResultadoComAviso>
  // Montado a cada uso (clienteOllamaAtual): chave e modelo trocados valem na hora.
  cliente: () => ClienteOllama
}

export interface OpcoesDeCotacao {
  // O assistente confere as ofertas contra a busca (T-20); sem isso, vale o filtro por termos (D34).
  conferir?: boolean
}

function juntarAvisos(...avisos: (string | null)[]): string | null {
  return avisos.filter(Boolean).join(' ') || null
}

// Busca (D4) + conferência pelo LLM (T-20) + estatísticas do core. A cotação rápida usa só o
// filtro por termos; a do item, a conferência, voltando ao filtro se o Ollama falhar.
export function criarCotador({ tokenApify, buscar, cliente }: DependenciasDoCotador) {
  return async function cotar(produto: string, { conferir = false }: OpcoesDeCotacao = {}): Promise<Cotacao> {
    let busca: ResultadoComAviso
    try {
      busca = await buscar(produto, tokenApify.ler())
    } catch (erro) {
      if (erro instanceof SemOfertas) throw new ErroParaUsuario(erro.message)
      throw erro
    }
    const { fonte, aviso, ofertas } = busca
    if (!conferir) return { produto, fonte, aviso, modelo: null, ...resumirCotacao(ofertas, produto) }

    // "Encontradas" passa a ser o que o assistente viu (D39).
    const candidatas = semRepetidas(ofertas).slice(0, MAXIMO_DE_CANDIDATAS)
    try {
      const assistente = cliente()
      const aceitas = await conferirOfertas(assistente, produto, candidatas)
      return { produto, fonte, aviso, modelo: assistente.modelo, ...resumirAceitas(candidatas.length, aceitas) }
    } catch (erro) {
      if (!(erro instanceof ErroOllama)) throw erro
      const semAssistente = `Assistente indisponível: ${erro.message} Valeram as ofertas com todos os termos.`
      return { produto, fonte, aviso: juntarAvisos(aviso, semAssistente), modelo: null, ...resumirCotacao(ofertas, produto) }
    }
  }
}

export type Cotador = ReturnType<typeof criarCotador>

// Só cotação com pelo menos uma oferta válida vira histórico.
export function cotacaoParaSalvar(cotacao: Cotacao): NovaCotacaoSalva | null {
  const { media, mediana, maximo, maisBarata, ofertas, modelo, baixaConfianca } = cotacao
  if (media === null || mediana === null || maximo === null || maisBarata === null) return null
  return { consulta: cotacao.produto, fonte: cotacao.fonte, minimo: maisBarata.preco, media, mediana, maximo, ofertas, modelo, baixaConfianca }
}
