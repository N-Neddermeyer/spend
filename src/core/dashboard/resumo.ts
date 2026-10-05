import type { ResumoMes } from '../../shared/schemas/dashboard'
import type { GastoFixo } from '../../shared/schemas/gastos-fixos'
import type { Parcelado } from '../../shared/schemas/parcelados'
import { totalMensalGastosFixos } from '../gastos-fixos/gastos-fixos'
import { totalDeParcelasNaCompetencia } from '../parcelados/parcelados'
import { salarioRecebidoNoMes, type FontesDoSalario } from '../renda/renda'

export interface DadosFinanceiros extends FontesDoSalario {
  gastosFixos: readonly GastoFixo[]
  parcelados: readonly Parcelado[]
}

export function resumoDoMes(dados: DadosFinanceiros, competencia: string): ResumoMes {
  const recebido = salarioRecebidoNoMes(dados, competencia)
  const liquido = recebido.salario?.liquido ?? 0
  const gastosFixos = totalMensalGastosFixos(dados.gastosFixos)
  const parcelas = totalDeParcelasNaCompetencia(dados.parcelados, competencia)
  const comprometido = gastosFixos + parcelas
  return { ...recebido, liquido, gastosFixos, parcelas, comprometido, sobra: liquido - comprometido }
}
