import type { AlertaLimite, ResumoMes } from '../shared/schemas/dashboard'
import { ESCALA_PONTOS_BASE } from '../shared/schemas/impostos'
import { liquidoDesconhecido } from './dashboard/resumo'

// Limite de comprometimento (RF-13): parcelas do mês ÷ líquido, em pontos-base.
// Gastos fixos ficam fora (escolha do usuário). Sem tabela de imposto o líquido é
// desconhecido, então não há percentual nem alerta.
//
// Percentual só para mostrar, arredondado para cima: acima do limite nunca aparece igual
// a ele (20,004% → 20,01%). null sem tabela ou sem líquido positivo.
export function percentualEmParcelas(mes: ResumoMes): number | null {
  if (liquidoDesconhecido(mes) || mes.liquido <= 0) return null
  return Math.ceil((mes.parcelas * ESCALA_PONTOS_BASE) / mes.liquido)
}

// Comparação exata em inteiros: no limite exato não passa. Sem líquido, qualquer parcela passa.
export function passaDoLimite(mes: ResumoMes, limite: number | null): boolean {
  if (limite === null || liquidoDesconhecido(mes)) return false
  return mes.parcelas * ESCALA_PONTOS_BASE > limite * Math.max(0, mes.liquido)
}

export function primeiroMesAcimaDoLimite(meses: readonly ResumoMes[], limite: number | null): string | null {
  return meses.find((mes) => passaDoLimite(mes, limite))?.competencia ?? null
}

// Alerta do dashboard para o mês: só quando passa do limite.
export function alertaDeLimite(mes: ResumoMes, limite: number | null): AlertaLimite | null {
  if (limite === null || !passaDoLimite(mes, limite)) return null
  return { limite, percentual: percentualEmParcelas(mes) }
}
