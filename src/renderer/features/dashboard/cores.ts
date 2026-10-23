import { CONFIGURACOES } from '../../../shared/defaults'
import type { BarraDaProjecao, IdBaseDoFluxo, IdNoFluxo, PersonalizacaoDashboard } from '../../../shared/schemas/dashboard'

// Um acento por nó (tokens.css, todos ≥ 3:1 sobre o card). Os mesmos tons marcam
// os cards do dashboard e as telas no menu: ciano = líquido, âmbar = fixos, rosa = parcelas.
const TOKEN_DO_NO: Record<IdBaseDoFluxo, string> = {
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

// Ramo de um grupo ("gastosFixos:3") → o grupo; nó comum → ele mesmo.
export function grupoDoNo(id: IdNoFluxo): IdBaseDoFluxo {
  return id.split(':')[0] as IdBaseDoFluxo
}

export const eRamo = (id: IdNoFluxo): boolean => grupoDoNo(id) !== id

export function tokenDoNo(id: IdNoFluxo): string {
  return TOKEN_DO_NO[grupoDoNo(id)]
}

// Cor escolhida pela engrenagem (T-26) ou, sem ela, a do grupo (nos ramos) e o acento do tema.
export function corDoNo(id: IdNoFluxo, cores: PersonalizacaoDashboard['coresSankey']): string {
  return cores[id] ?? cores[grupoDoNo(id)] ?? `var(${tokenDoNo(id)})`
}

// Antes de carregar: o padrão da config (nada escolhido).
export const PERSONALIZACAO_VAZIA: PersonalizacaoDashboard = CONFIGURACOES.personalizacaoDashboard.padrao
