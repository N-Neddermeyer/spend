import { dividirArredondando, ehCentavos, type Centavos } from '../money'
import { ESCALA_PONTOS_BASE, type ParametrosInss } from '../../shared/schemas/impostos'

// Progressivo: cada faixa incide só sobre o trecho do salário dentro dela; acima do
// limite da última faixa (teto) não há contribuição. Arredonda uma vez, no total.
export function calcularInss(bruto: Centavos, parametros: ParametrosInss): Centavos {
  if (!ehCentavos(bruto) || bruto < 0) throw new Error(`Salário bruto inválido: ${bruto}`)

  let limiteAnterior = 0
  let totalEmPontosBase = 0
  for (const { ate, aliquotaPontosBase } of parametros.faixas) {
    const trecho = Math.min(bruto, ate) - limiteAnterior
    if (trecho <= 0) break
    totalEmPontosBase += trecho * aliquotaPontosBase
    limiteAnterior = ate
  }
  return dividirArredondando(totalEmPontosBase, ESCALA_PONTOS_BASE)
}
