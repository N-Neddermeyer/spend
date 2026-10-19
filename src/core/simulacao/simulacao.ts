import type { ResumoMes } from '../../shared/schemas/dashboard'
import type { CondicoesDaCompra, Simulacao } from '../../shared/schemas/simulacao'
import { MESES_DE_PROJECAO, projecao } from '../dashboard/projecao'
import type { DadosFinanceiros } from '../dashboard/resumo'

// Meses sem tabela de imposto têm líquido desconhecido: a sobra deles não diz nada.
const semTabela = (mes: ResumoMes) => mes.aviso?.tipo === 'sem-tabela'

export function primeiroMesNegativo(meses: readonly ResumoMes[]): string | null {
  return meses.find((mes) => !semTabela(mes) && mes.sobra < 0)?.competencia ?? null
}

// "Posso comprar?" (RF-11): a projeção de sempre, sem e com a compra como mais um parcelado.
export function simularCompra(
  dados: DadosFinanceiros,
  compra: CondicoesDaCompra,
  inicio: string,
  meses = MESES_DE_PROJECAO,
): Simulacao {
  const antes = projecao(dados, inicio, meses)
  const depois = projecao({ ...dados, parcelados: [...dados.parcelados, compra] }, inicio, meses)
  return {
    antes,
    depois,
    primeiroNegativoAntes: primeiroMesNegativo(antes),
    primeiroNegativoDepois: primeiroMesNegativo(depois),
    // A compra não muda o líquido: os meses sem tabela são os mesmos antes e depois.
    mesesSemTabela: antes.filter(semTabela).map((mes) => mes.competencia),
  }
}
