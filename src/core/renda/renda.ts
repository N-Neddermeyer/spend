import type { ParametrosInss, ParametrosIrrf, TabelaInss, TabelaIrrf } from '../../shared/schemas/impostos'
import type { Renda, SalarioLiquido, SalarioRecebido } from '../../shared/schemas/renda'
import { exigirCompetencia, somarMeses } from '../competencia'
import { calcularInss } from '../impostos/inss'
import { calcularIrrf } from '../impostos/irrf'
import type { Centavos } from '../money'
import { valorVigente } from '../vigencia'

export function calcularSalarioLiquido(
  salarioBruto: Centavos,
  dependentes: number,
  tabelas: { inss: ParametrosInss; irrf: ParametrosIrrf },
): SalarioLiquido {
  const inss = calcularInss(salarioBruto, tabelas.inss)
  const irrf = calcularIrrf({ bruto: salarioBruto, inss, dependentes }, tabelas.irrf)
  return { salarioBruto, inss, irrf, liquido: salarioBruto - inss - irrf.irrf }
}

export interface FontesDoSalario {
  rendas: readonly Renda[]
  tabelasInss: readonly TabelaInss[]
  tabelasIrrf: readonly TabelaIrrf[]
  dependentes: number
}

// Regime de caixa (D1/D30): o salário recebido em M foi trabalhado em M−1. O INSS segue
// a competência trabalhada (tabela de M−1); o IRRF segue a data do pagamento (tabela de M),
// por isso o salário de dez/2025 pago em jan/2026 já tem o redutor de 2026.
export function salarioRecebidoNoMes(fontes: FontesDoSalario, competencia: string): SalarioRecebido {
  exigirCompetencia(competencia)
  const competenciaDoSalario = somarMeses(competencia, -1)
  const semSalario = (aviso: SalarioRecebido['aviso']) => ({ competencia, competenciaDoSalario, salario: null, aviso })

  const renda = valorVigente(fontes.rendas, competenciaDoSalario)
  if (!renda) return semSalario({ tipo: 'sem-renda' })
  const inss = valorVigente(fontes.tabelasInss, competenciaDoSalario)
  if (!inss) return semSalario({ tipo: 'sem-tabela', imposto: 'INSS' })
  const irrf = valorVigente(fontes.tabelasIrrf, competencia)
  if (!irrf) return semSalario({ tipo: 'sem-tabela', imposto: 'IRRF' })

  const salario = calcularSalarioLiquido(renda.salarioBruto, fontes.dependentes, {
    inss: inss.parametros,
    irrf: irrf.parametros,
  })
  return { competencia, competenciaDoSalario, salario, aviso: null }
}
