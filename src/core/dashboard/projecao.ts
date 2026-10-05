import type { ResumoMes } from '../../shared/schemas/dashboard'
import { exigirCompetencia, somarMeses } from '../competencia'
import { resumoDoMes, type DadosFinanceiros } from './resumo'

export const MESES_DE_PROJECAO = 12

// Projeção mês a mês a partir de `inicio` (inclusive): reflete o fim das parcelas, as
// quitações e os reajustes de salário já cadastrados com vigência futura.
export function projecao(dados: DadosFinanceiros, inicio: string, meses = MESES_DE_PROJECAO): ResumoMes[] {
  exigirCompetencia(inicio)
  if (!Number.isInteger(meses) || meses < 1) throw new Error(`Quantidade de meses inválida: ${meses}`)
  return Array.from({ length: meses }, (_, indice) => resumoDoMes(dados, somarMeses(inicio, indice)))
}
