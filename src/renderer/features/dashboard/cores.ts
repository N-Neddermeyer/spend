import type { IdNoFluxo } from '../../../shared/schemas/dashboard'

// Um acento por nó (tokens.css, todos ≥ 3:1 sobre o card). Os mesmos tons marcam
// os cards do dashboard e as telas no menu: ciano = líquido, âmbar = fixos, rosa = parcelas.
export const COR_DO_NO: Record<IdNoFluxo, string> = {
  bruto: 'var(--cor-ceu)',
  impostos: 'var(--cor-violeta)',
  liquido: 'var(--cor-ciano)',
  gastosFixos: 'var(--cor-ambar)',
  parcelas: 'var(--cor-rosa)',
  sobra: 'var(--cor-positivo)',
  deficit: 'var(--cor-negativo)',
}
