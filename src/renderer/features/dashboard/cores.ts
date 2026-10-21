import { CONFIGURACOES } from '../../../shared/defaults'
import type { BarraDaProjecao, IdNoFluxo, PersonalizacaoDashboard } from '../../../shared/schemas/dashboard'

// Um acento por nó (tokens.css, todos ≥ 3:1 sobre o card). Os mesmos tons marcam
// os cards do dashboard e as telas no menu: ciano = líquido, âmbar = fixos, rosa = parcelas.
export const TOKEN_DO_NO: Record<IdNoFluxo, string> = {
  bruto: '--cor-ceu',
  impostos: '--cor-violeta',
  liquido: '--cor-ciano',
  gastosFixos: '--cor-ambar',
  parcelas: '--cor-rosa',
  sobra: '--cor-positivo',
  deficit: '--cor-negativo',
}

export const TOKEN_DA_BARRA: Record<BarraDaProjecao, string> = {
  positiva: '--cor-positivo',
  negativa: '--cor-negativo',
}

// Cor escolhida pela engrenagem (T-26) ou, sem ela, o acento do tema.
export function corDoNo(id: IdNoFluxo, cores: PersonalizacaoDashboard['coresSankey']): string {
  return cores[id] ?? `var(${TOKEN_DO_NO[id]})`
}

// Antes de carregar: o padrão da config (nada escolhido).
export const PERSONALIZACAO_VAZIA: PersonalizacaoDashboard = CONFIGURACOES.personalizacaoDashboard.padrao
