import type { ResumoMes } from '../../shared/schemas/dashboard'
import type { CondicoesDaCompra, Financas, Simulacao } from '../../shared/schemas/simulacao'
import { MESES_DE_PROJECAO, projecao } from '../dashboard/projecao'
import { liquidoDesconhecido, type DadosFinanceiros } from '../dashboard/resumo'
import { primeiroMesAcimaDoLimite } from '../limites'
import type { Centavos } from '../money'
import { compararAVistaParcelado } from './valor-presente'

export function primeiroMesNegativo(meses: readonly ResumoMes[]): string | null {
  return meses.find((mes) => !liquidoDesconhecido(mes) && mes.sobra < 0)?.competencia ?? null
}

export interface OpcoesDaSimulacao {
  financas: Financas
  // Preço à vista para comparar com o parcelado; null = o total (parcelado sem juros).
  precoAVista: Centavos | null
  meses?: number
}

function comparacao(compra: CondicoesDaCompra, { financas, precoAVista }: OpcoesDaSimulacao): Simulacao['comparacao'] {
  if (compra.numParcelas === 1) return null
  if (financas.cdiAnual === null) return { tipo: 'sem-cdi' }
  const rendimento = { cdiAnual: financas.cdiAnual, percentualDoCdi: financas.percentualDoCdi }
  return { tipo: 'ok', rendimento, ...compararAVistaParcelado(precoAVista ?? compra.valorTotal, compra, rendimento) }
}

// "Posso comprar?" (RF-11): a projeção de sempre, sem e com a compra como mais um parcelado,
// com o limite de comprometimento e a comparação à vista × parcelado (RF-12, RF-13).
export function simularCompra(
  dados: DadosFinanceiros,
  compra: CondicoesDaCompra,
  inicio: string,
  opcoes: OpcoesDaSimulacao,
): Simulacao {
  const meses = opcoes.meses ?? MESES_DE_PROJECAO
  const antes = projecao(dados, inicio, meses)
  const depois = projecao({ ...dados, parcelados: [...dados.parcelados, compra] }, inicio, meses)
  const { limiteParcelas } = opcoes.financas
  return {
    antes,
    depois,
    primeiroNegativoAntes: primeiroMesNegativo(antes),
    primeiroNegativoDepois: primeiroMesNegativo(depois),
    // A compra não muda o líquido: os meses sem tabela são os mesmos antes e depois.
    mesesSemTabela: antes.filter(liquidoDesconhecido).map((mes) => mes.competencia),
    limiteParcelas,
    primeiroAcimaDoLimiteAntes: primeiroMesAcimaDoLimite(antes, limiteParcelas),
    primeiroAcimaDoLimiteDepois: primeiroMesAcimaDoLimite(depois, limiteParcelas),
    comparacao: comparacao(compra, opcoes),
  }
}
