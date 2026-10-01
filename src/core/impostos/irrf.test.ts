import { describe, expect, it } from 'vitest'
import { calcularInss } from './inss'
import { calcularIrrf } from './irrf'
import { INSS_2026, IRRF_2025_05, IRRF_2026 } from './tabelas-2026.fixture'

const irrf2026 = (bruto: number, dependentes = 0) =>
  calcularIrrf({ bruto, inss: calcularInss(bruto, INSS_2026), dependentes }, IRRF_2026)

describe('calcularIrrf (tabela 2026 com redutor)', () => {
  it('salário zero não tem imposto', () => {
    expect(irrf2026(0)).toMatchObject({ base: 0, impostoTabela: 0, reducao: 0, irrf: 0 })
  })

  it('isento pela tabela: R$ 3.000,00 com desconto simplificado', () => {
    expect(irrf2026(300000)).toEqual({
      deducaoAplicada: 'simplificada',
      deducao: 60720,
      base: 239280,
      impostoTabela: 0,
      reducao: 0,
      irrf: 0,
    })
  })

  it('limite da isenção total: R$ 5.000,00 tem imposto de tabela 312,89 e redução igual', () => {
    expect(irrf2026(500000)).toEqual({
      deducaoAplicada: 'simplificada',
      deducao: 60720,
      base: 439280,
      impostoTabela: 31289,
      reducao: 31289,
      irrf: 0,
    })
  })

  it('faixa do redutor: R$ 6.000,00 reduz 978,62 − 0,133145 × 6.000 = 179,75', () => {
    expect(irrf2026(600000)).toEqual({
      deducaoAplicada: 'legal',
      deducao: 64151,
      base: 535849,
      impostoTabela: 56485,
      reducao: 17975,
      irrf: 38510,
    })
  })

  it('R$ 5.000,01 entra na redução parcial: 978,62 − 665,73 = 312,89, ainda zera o imposto', () => {
    expect(irrf2026(500001)).toMatchObject({ base: 439281, impostoTabela: 31289, reducao: 31289, irrf: 0 })
  })

  it('limite exato da redução parcial (R$ 7.350,00) zera a redução', () => {
    // A redução exata é 978,62 − 978,61575 = 0,00425, que arredonda para zero.
    expect(irrf2026(735000)).toMatchObject({ impostoTabela: 88413, reducao: 0, irrf: 88413 })
  })

  it('um centavo acima do limite não tem redução', () => {
    expect(irrf2026(735001)).toMatchObject({ reducao: 0, irrf: 88413 })
  })

  it('acima do redutor e do teto do INSS: R$ 10.000,00', () => {
    expect(irrf2026(1000000)).toMatchObject({ deducao: 98809, base: 901191, impostoTabela: 156955, irrf: 156955 })
  })

  it('dependentes entram na dedução legal: R$ 6.000,00 com 2 dependentes', () => {
    expect(irrf2026(600000, 2)).toEqual({
      deducaoAplicada: 'legal',
      deducao: 102069,
      base: 497931,
      impostoTabela: 46058,
      reducao: 17975,
      irrf: 28083,
    })
  })

  it('redução maior que o imposto de tabela só zera o imposto, nunca o deixa negativo', () => {
    // R$ 5.001,00 com 10 dependentes: tabela dá 13,10; a fórmula daria 978,62 − 665,86 = 312,76.
    expect(irrf2026(500100, 10)).toEqual({
      deducaoAplicada: 'legal',
      deducao: 239755,
      base: 260345,
      impostoTabela: 1310,
      reducao: 1310,
      irrf: 0,
    })
  })
})

describe('calcularIrrf (tabela 2025-05, sem redutor)', () => {
  it('R$ 5.000,00 paga o imposto de tabela inteiro', () => {
    expect(calcularIrrf({ bruto: 500000, inss: 50151, dependentes: 0 }, IRRF_2025_05)).toMatchObject({
      impostoTabela: 31289,
      reducao: 0,
      irrf: 31289,
    })
  })
})

describe('calcularIrrf — limites das faixas (tabela 2025-05, sem redutor)', () => {
  // INSS de R$ 700,00 força a dedução legal; base = bruto − 70000.
  const pelaBase = (base: number) =>
    calcularIrrf({ bruto: base + 70000, inss: 70000, dependentes: 0 }, IRRF_2025_05).impostoTabela

  it.each([
    ['limite da faixa isenta', 242880, 0],
    ['1 centavo na faixa de 7,5%', 242881, 0],
    ['limite da faixa de 7,5%', 282665, 2984],
    ['1 centavo na faixa de 15%', 282666, 2984],
    ['limite da faixa de 15%', 375105, 16850],
    ['1 centavo na faixa de 22,5%', 375106, 16850],
    ['limite da faixa de 22,5%', 466468, 37406],
    ['1 centavo na faixa de 27,5%', 466469, 37406],
  ])('%s (base %i)', (_caso, base, esperado) => {
    expect(pelaBase(base)).toBe(esperado)
  })
})

describe('calcularIrrf — entradas inválidas', () => {
  it.each([
    { bruto: -1, inss: 0, dependentes: 0 },
    { bruto: 1000.5, inss: 0, dependentes: 0 },
    { bruto: 1_000_000_001, inss: 0, dependentes: 0 },
    { bruto: 100000, inss: -1, dependentes: 0 },
    { bruto: 100000, inss: 0.5, dependentes: 0 },
    { bruto: 100000, inss: 0, dependentes: -1 },
    { bruto: 100000, inss: 0, dependentes: 1.5 },
    { bruto: 100000, inss: 0, dependentes: Number.NaN },
  ])('rejeita %o', (entrada) => {
    expect(() => calcularIrrf(entrada, IRRF_2026)).toThrow()
  })
})
