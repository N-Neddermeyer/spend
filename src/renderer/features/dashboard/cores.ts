import type { IdNoFluxo } from '../../../shared/schemas/dashboard'

// Escala --cor-grafico-* (tokens.css, todas ≥ 3:1 sobre o card): quanto mais claro,
// mais destaque. Impostos recuam; a Sobra é o tom mais claro.
export const COR_DO_NO: Record<IdNoFluxo, string> = {
  impostos: 'var(--cor-grafico-1)',
  parcelas: 'var(--cor-grafico-2)',
  gastosFixos: 'var(--cor-grafico-3)',
  liquido: 'var(--cor-grafico-4)',
  bruto: 'var(--cor-grafico-5)',
  deficit: 'var(--cor-grafico-6)',
  sobra: 'var(--cor-grafico-7)',
}
