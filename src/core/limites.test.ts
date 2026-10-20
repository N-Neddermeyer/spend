import { describe, expect, it } from 'vitest'
import type { ResumoMes } from '../shared/schemas/dashboard'
import { alertaDeLimite, passaDoLimite, percentualEmParcelas, primeiroMesAcimaDoLimite } from './limites'

// Líquido de R$ 1.000,00; o limite de 30% é R$ 300,00 em parcelas.
function mes(parcelas: number, extra: Partial<ResumoMes> = {}): ResumoMes {
  return {
    competencia: '2026-10',
    competenciaDoSalario: '2026-09',
    salario: null,
    aviso: null,
    liquido: 100000,
    gastosFixos: 50000,
    parcelas,
    comprometido: 50000 + parcelas,
    sobra: 50000 - parcelas,
    ...extra,
  }
}

const TRINTA_POR_CENTO = 3000

describe('passaDoLimite', () => {
  it('no limite exato não passa; um centavo acima passa', () => {
    expect(passaDoLimite(mes(30000), TRINTA_POR_CENTO)).toBe(false)
    expect(passaDoLimite(mes(30001), TRINTA_POR_CENTO)).toBe(true)
  })

  it('gastos fixos não contam, só parcelas', () => {
    expect(passaDoLimite(mes(0, { gastosFixos: 99000 }), TRINTA_POR_CENTO)).toBe(false)
  })

  it('sem limite configurado ou sem tabela de imposto: sem alerta', () => {
    expect(passaDoLimite(mes(90000), null)).toBe(false)
    const semTabela = mes(90000, { aviso: { tipo: 'sem-tabela', imposto: 'INSS' }, liquido: 0 })
    expect(passaDoLimite(semTabela, TRINTA_POR_CENTO)).toBe(false)
  })

  it('sem renda: qualquer parcela passa, nenhuma parcela não', () => {
    expect(passaDoLimite(mes(1, { aviso: { tipo: 'sem-renda' }, liquido: 0 }), TRINTA_POR_CENTO)).toBe(true)
    expect(passaDoLimite(mes(0, { aviso: { tipo: 'sem-renda' }, liquido: 0 }), TRINTA_POR_CENTO)).toBe(false)
  })
})

describe('percentualEmParcelas', () => {
  it('em pontos-base, arredondado para cima', () => {
    expect(percentualEmParcelas(mes(30000))).toBe(3000)
    // 33.331 / 100.000 = 33,331% → 3334 pontos-base.
    expect(percentualEmParcelas(mes(33331))).toBe(3334)
  })

  it('um centavo acima do limite nunca aparece igual ao limite', () => {
    // Limite de 20% sobre R$ 1.000,00 = R$ 200,00; R$ 200,01 = 20,001%.
    expect(passaDoLimite(mes(20001), 2000)).toBe(true)
    expect(percentualEmParcelas(mes(20001))).toBe(2001)
  })

  it('sem líquido positivo ou sem tabela: null', () => {
    expect(percentualEmParcelas(mes(100, { liquido: 0 }))).toBeNull()
    expect(percentualEmParcelas(mes(100, { aviso: { tipo: 'sem-tabela', imposto: 'IRRF' } }))).toBeNull()
  })
})

describe('alertaDeLimite e primeiroMesAcimaDoLimite', () => {
  it('alerta só acima do limite, com o percentual', () => {
    expect(alertaDeLimite(mes(30000), TRINTA_POR_CENTO)).toBeNull()
    expect(alertaDeLimite(mes(35000), TRINTA_POR_CENTO)).toEqual({ limite: 3000, percentual: 3500 })
    expect(alertaDeLimite(mes(35000), null)).toBeNull()
  })

  it('primeiro mês que passa, ou null', () => {
    const meses = [mes(10000), mes(30000, { competencia: '2026-11' }), mes(40000, { competencia: '2026-12' })]
    expect(primeiroMesAcimaDoLimite(meses, TRINTA_POR_CENTO)).toBe('2026-12')
    expect(primeiroMesAcimaDoLimite(meses, null)).toBeNull()
    expect(primeiroMesAcimaDoLimite([], TRINTA_POR_CENTO)).toBeNull()
  })
})
