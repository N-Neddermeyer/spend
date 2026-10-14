import type { Oferta } from '../../shared/schemas/cotacao'
import { dividirArredondando, somar, type Centavos } from '../money'

// Abaixo disso a cotação vale, mas fica marcada como "baixa confiança" (T-20).
export const MINIMO_PARA_CONFIANCA = 3
// Com menos preços os quartis não dizem nada e nenhuma oferta sai como fora da curva.
export const MINIMO_PARA_IQR = 4

export interface Agregado {
  // As que entram nas estatísticas, da mais barata para a mais cara.
  ofertas: Oferta[]
  // Descartadas pela regra do IQR (kit, peça avulsa, anúncio estranho que passou na conferência).
  foraDaCurva: Oferta[]
  minimo: Centavos
  media: Centavos
  mediana: Centavos
  maximo: Centavos
  baixaConfianca: boolean
}

// Com quantidade par, média dos dois do meio, arredondada como o resto do app (D20).
export function mediana(precos: Centavos[]): Centavos | null {
  if (precos.length === 0) return null
  const ordenados = [...precos].sort((a, b) => a - b)
  const meio = Math.floor(ordenados.length / 2)
  const direita = ordenados[meio] ?? 0
  if (ordenados.length % 2 === 1) return direita
  return dividirArredondando((ordenados[meio - 1] ?? 0) + direita, 2)
}

// Mediana em dobro (soma dos dois do meio): fica inteira e exata, sem arredondar.
function medianaEmDobro(ordenados: Centavos[]): number {
  const meio = Math.floor(ordenados.length / 2)
  const direita = ordenados[meio] ?? 0
  return ordenados.length % 2 === 1 ? 2 * direita : (ordenados[meio - 1] ?? 0) + direita
}

// Quartis de Tukey em dobro (2·Q1 e 2·Q3): medianas da metade de baixo e da de cima (sem o do
// meio, se ímpar). Em dobro para os limites saírem exatos em inteiros.
export function quartisEmDobro(precos: Centavos[]): { q1: number; q3: number } | null {
  if (precos.length < MINIMO_PARA_IQR) return null
  const ordenados = [...precos].sort((a, b) => a - b)
  const metade = Math.floor(ordenados.length / 2)
  return { q1: medianaEmDobro(ordenados.slice(0, metade)), q3: medianaEmDobro(ordenados.slice(ordenados.length - metade)) }
}

// Regra de Tukey: fora de [Q1 − 1,5·IQR, Q3 + 1,5·IQR]. Com os quartis em dobro, tudo vezes 4:
// 4·preço contra 2·(2·Q1) − 3·(2·IQR) e 2·(2·Q3) + 3·(2·IQR).
export function separarForaDaCurva(ofertas: Oferta[]): { dentro: Oferta[]; fora: Oferta[] } {
  const limites = quartisEmDobro(ofertas.map(({ preco }) => preco))
  if (!limites) return { dentro: ofertas, fora: [] }
  const { q1, q3 } = limites
  const iqr = q3 - q1
  const foraDaCurva = (preco: Centavos) => 4 * preco < 2 * q1 - 3 * iqr || 4 * preco > 2 * q3 + 3 * iqr
  return { dentro: ofertas.filter(({ preco }) => !foraDaCurva(preco)), fora: ofertas.filter(({ preco }) => foraDaCurva(preco)) }
}

// Estatísticas feitas pelo código, nunca pelo LLM (CLAUDE.md, etapa 4). Sem oferta, sem cotação.
export function agregar(ofertas: Oferta[]): Agregado | null {
  const { dentro, fora } = separarForaDaCurva(ofertas)
  const ordenadas = [...dentro].sort((a, b) => a.preco - b.preco)
  const precos = ordenadas.map(({ preco }) => preco)
  const minimo = precos[0]
  const maximo = precos.at(-1)
  const meio = mediana(precos)
  if (minimo === undefined || maximo === undefined || meio === null) return null
  return {
    ofertas: ordenadas,
    foraDaCurva: [...fora].sort((a, b) => a.preco - b.preco),
    minimo,
    media: dividirArredondando(somar(...precos), precos.length),
    mediana: meio,
    maximo,
    baixaConfianca: precos.length < MINIMO_PARA_CONFIANCA,
  }
}
