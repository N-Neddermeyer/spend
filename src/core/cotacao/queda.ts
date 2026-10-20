import { ESCALA_PONTOS_BASE } from '../../shared/schemas/impostos'
import type { Centavos } from '../money'

const MS_POR_DIA = 86_400_000

interface Consultada {
  consultadoEm: string
}

interface ComMediana {
  mediana: Centavos
}

interface CotacaoComparavel extends ComMediana {
  // A busca usada: refinar o item muda o produto, e as medianas deixam de ser comparáveis.
  consulta: string
}

export interface Queda {
  anterior: Centavos
  atual: Centavos
  // Em pontos-base, arredondada para cima: acima do limiar nunca aparece igual a ele.
  percentual: number
}

// Dias inteiros desde a consulta (relógio adiantado conta como 0).
export function diasDesde({ consultadoEm }: Consultada, agora: Date): number {
  const consultada = Date.parse(consultadoEm)
  if (Number.isNaN(consultada) || Number.isNaN(agora.getTime())) throw new Error(`Data inválida: ${consultadoEm}`)
  return Math.max(0, Math.floor((agora.getTime() - consultada) / MS_POR_DIA))
}

// Defasada a partir de `dias` dias (D44).
export function cotacaoDefasada(cotacao: Consultada, agora: Date, dias: number): boolean {
  if (!Number.isInteger(dias) || dias < 1) throw new Error(`Dias inválidos: ${dias}`)
  return diasDesde(cotacao, agora) >= dias
}

// Variação da mediana em pontos-base, com sinal (queda é negativa); módulo arredondado para cima.
export function variacaoDaMediana(anterior: ComMediana, atual: ComMediana): number {
  if (anterior.mediana <= 0) throw new Error(`Mediana inválida: ${anterior.mediana}`)
  const diferenca = atual.mediana - anterior.mediana
  const modulo = Math.ceil((Math.abs(diferenca) * ESCALA_PONTOS_BASE) / anterior.mediana)
  return diferenca < 0 ? -modulo : modulo
}

// Só cotações com a mesma busca são comparáveis.
export function mesmaBusca(anterior: CotacaoComparavel, atual: CotacaoComparavel): boolean {
  return anterior.consulta === atual.consulta
}

// Queda da mediana acima de `quedaMinima` (pontos-base) entre a cotação anterior e a atual,
// feitas com a mesma busca. Conta exata em inteiros: no limiar exato não alerta.
export function alertaDeQueda(
  anterior: CotacaoComparavel | null,
  atual: CotacaoComparavel | null,
  quedaMinima: number,
): Queda | null {
  if (!anterior || !atual || !mesmaBusca(anterior, atual)) return null
  const queda = anterior.mediana - atual.mediana
  if (queda * ESCALA_PONTOS_BASE <= quedaMinima * anterior.mediana) return null
  return { anterior: anterior.mediana, atual: atual.mediana, percentual: -variacaoDaMediana(anterior, atual) }
}
