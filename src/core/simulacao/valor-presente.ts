import { ESCALA_PONTOS_BASE } from '../../shared/schemas/impostos'
import type { CondicoesDaCompra, Rendimento } from '../../shared/schemas/simulacao'
import type { Centavos } from '../money'
import { cronograma } from '../parcelados/parcelados'

// Taxa mensal equivalente a "% do CDI" de um CDI anual: (1 + CDI × %)^(1/12) − 1.
// É um fator de desconto, não dinheiro; o valor em centavos só sai arredondado no fim.
export function taxaMensal({ cdiAnual, percentualDoCdi }: Rendimento): number {
  const anual = (cdiAnual / ESCALA_PONTOS_BASE) * (percentualDoCdi / ESCALA_PONTOS_BASE)
  return (1 + anual) ** (1 / 12) - 1
}

// Quanto as parcelas valem no mês da compra se o dinheiro rendesse até cada vencimento:
// a 1ª parcela (mês da compra) não é descontada; a k-ésima, por k − 1 meses. Um só
// arredondamento (meio para cima), no total.
export function valorPresenteDasParcelas(compra: CondicoesDaCompra, rendimento: Rendimento): Centavos {
  const fator = 1 + taxaMensal(rendimento)
  const total = cronograma(compra).reduce((soma, parcela) => soma + parcela.valor / fator ** (parcela.numero - 1), 0)
  return Math.round(total)
}

export type MaisBarato = 'avista' | 'parcelado' | 'empate'

export interface Comparacao {
  precoAVista: Centavos
  totalParcelado: Centavos
  valorPresente: Centavos
  maisBarato: MaisBarato
  // Sempre positiva (ou zero no empate): quanto a opção mais barata economiza.
  diferenca: Centavos
}

// À vista × parcelado (RF-12): o preço à vista é pago no mês da compra, as parcelas
// valem o seu valor presente. Parcelado sem juros e CDI positivo: o parcelado ganha.
export function compararAVistaParcelado(precoAVista: Centavos, compra: CondicoesDaCompra, rendimento: Rendimento): Comparacao {
  if (!Number.isSafeInteger(precoAVista) || precoAVista <= 0) throw new Error(`Preço à vista inválido: ${precoAVista}`)
  const valorPresente = valorPresenteDasParcelas(compra, rendimento)
  const maisBarato: MaisBarato = precoAVista === valorPresente ? 'empate' : precoAVista < valorPresente ? 'avista' : 'parcelado'
  return {
    precoAVista,
    totalParcelado: compra.valorTotal,
    valorPresente,
    maisBarato,
    diferenca: Math.abs(precoAVista - valorPresente),
  }
}
