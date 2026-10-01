import { describe, expect, it } from 'vitest'
import { calcularInss } from './inss'
import { INSS_2026 } from './tabelas-2026.fixture'

describe('calcularInss (tabela 2026)', () => {
  it.each([
    ['salário zero', 0, 0],
    ['1ª faixa, abaixo do limite (R$ 1.000,00 × 7,5%)', 100000, 7500],
    ['limite exato da 1ª faixa (121,575 → 121,58)', 162100, 12158],
    ['1 centavo acima da 1ª faixa (121,575 + 0,0009)', 162101, 12158],
    ['limite exato da 2ª faixa (121,575 + 115,3656)', 290284, 23694],
    ['limite exato da 3ª faixa (… + 174,1716 = 411,1122)', 435427, 41111],
    ['3ª faixa, R$ 3.000,00', 300000, 24860],
    ['4ª faixa, R$ 5.000,00', 500000, 50151],
    ['4ª faixa, R$ 6.000,00', 600000, 64151],
    ['teto exato, R$ 8.475,55', 847555, 98809],
    ['acima do teto não contribui mais', 1500000, 98809],
  ])('%s', (_caso, bruto, esperado) => {
    expect(calcularInss(bruto, INSS_2026)).toBe(esperado)
  })

  it('rejeita salário negativo ou fracionário', () => {
    expect(() => calcularInss(-1, INSS_2026)).toThrow()
    expect(() => calcularInss(1000.5, INSS_2026)).toThrow()
  })
})
