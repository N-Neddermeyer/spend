import { describe, expect, it } from 'vitest'
import { INSS_2026, IRRF_2026 } from '../impostos/tabelas-2026.fixture'
import { calcularSalarioLiquido } from './renda'

const tabelas = { inss: INSS_2026, irrf: IRRF_2026 }

describe('calcularSalarioLiquido', () => {
  it('bruto − INSS − IRRF: R$ 6.000,00 sem dependentes', () => {
    const resultado = calcularSalarioLiquido(600000, 0, tabelas)
    expect(resultado).toMatchObject({ salarioBruto: 600000, inss: 64151, liquido: 497339 })
    expect(resultado.irrf.irrf).toBe(38510)
  })

  it('isento do IRRF: R$ 5.000,00 perde só o INSS', () => {
    expect(calcularSalarioLiquido(500000, 0, tabelas).liquido).toBe(449849)
  })

  it('dependentes aumentam o líquido', () => {
    expect(calcularSalarioLiquido(600000, 2, tabelas).liquido).toBe(600000 - 64151 - 28083)
  })

  it('salário zero dá líquido zero', () => {
    expect(calcularSalarioLiquido(0, 0, tabelas).liquido).toBe(0)
  })

  it('propaga entradas inválidas', () => {
    expect(() => calcularSalarioLiquido(-1, 0, tabelas)).toThrow()
    expect(() => calcularSalarioLiquido(600000, -1, tabelas)).toThrow()
  })
})
