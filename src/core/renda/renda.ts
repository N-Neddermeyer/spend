import type { ParametrosInss, ParametrosIrrf } from '../../shared/schemas/impostos'
import type { SalarioLiquido } from '../../shared/schemas/renda'
import { calcularInss } from '../impostos/inss'
import { calcularIrrf } from '../impostos/irrf'
import type { Centavos } from '../money'

export function calcularSalarioLiquido(
  salarioBruto: Centavos,
  dependentes: number,
  tabelas: { inss: ParametrosInss; irrf: ParametrosIrrf },
): SalarioLiquido {
  const inss = calcularInss(salarioBruto, tabelas.inss)
  const irrf = calcularIrrf({ bruto: salarioBruto, inss, dependentes }, tabelas.irrf)
  return { salarioBruto, inss, irrf, liquido: salarioBruto - inss - irrf.irrf }
}
