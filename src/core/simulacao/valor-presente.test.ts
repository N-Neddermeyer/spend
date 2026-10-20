import { describe, expect, it } from 'vitest'
import { compararAVistaParcelado, taxaMensal, valorPresenteDasParcelas } from './valor-presente'

// CDI de 12% a.a. a 100%: ~0,9489% ao mês.
const cdi12 = { cdiAnual: 1200, percentualDoCdi: 10_000 }
const cdiZero = { cdiAnual: 0, percentualDoCdi: 10_000 }
// R$ 3.000,00 em 3× sem juros a partir de novembro.
const tresVezes = { valorTotal: 300000, numParcelas: 3, dataPrimeiraParcela: '2026-11-10' }

describe('taxaMensal', () => {
  it('equivalente composta de CDI × % do CDI', () => {
    expect(taxaMensal(cdi12)).toBeCloseTo(0.0094888, 7)
    expect(taxaMensal({ cdiAnual: 1200, percentualDoCdi: 5000 })).toBeCloseTo(1.06 ** (1 / 12) - 1, 12)
  })

  it('CDI zero ou 0% do CDI: sem rendimento', () => {
    expect(taxaMensal(cdiZero)).toBe(0)
    expect(taxaMensal({ cdiAnual: 1200, percentualDoCdi: 0 })).toBe(0)
  })
})

describe('valorPresenteDasParcelas', () => {
  it('1ª parcela sem desconto, as seguintes descontadas mês a mês, arredondado uma vez', () => {
    // 100.000 × (1 + 1/1,00949 + 1/1,00949²) = 297.188,95…
    expect(valorPresenteDasParcelas(tresVezes, cdi12)).toBe(297189)
  })

  it('CDI zero: valor presente igual ao total, em centavos exatos', () => {
    expect(valorPresenteDasParcelas(tresVezes, cdiZero)).toBe(300000)
    expect(valorPresenteDasParcelas({ ...tresVezes, valorTotal: 100001 }, cdiZero)).toBe(100001)
  })

  it('usa o cronograma: resto dos centavos na 1ª parcela', () => {
    // 33.335 + 33.333/1,00949 + 33.333/1,00949² = 99.063,99…
    expect(valorPresenteDasParcelas({ ...tresVezes, valorTotal: 100001 }, cdi12)).toBe(99064)
  })

  it('à vista (1×) não é descontado; 50% do CDI desconta menos', () => {
    expect(valorPresenteDasParcelas({ ...tresVezes, numParcelas: 1 }, cdi12)).toBe(300000)
    const dezVezes = { valorTotal: 1000000, numParcelas: 10, dataPrimeiraParcela: '2026-11-10' }
    expect(valorPresenteDasParcelas(dezVezes, { cdiAnual: 1200, percentualDoCdi: 5000 })).toBe(978481)
  })
})

describe('compararAVistaParcelado', () => {
  it('parcelado sem juros e CDI positivo: parcelado mais barato pelo rendimento', () => {
    expect(compararAVistaParcelado(300000, tresVezes, cdi12)).toEqual({
      precoAVista: 300000,
      totalParcelado: 300000,
      valorPresente: 297189,
      maisBarato: 'parcelado',
      diferenca: 2811,
    })
  })

  it('desconto à vista maior que o rendimento: à vista mais barato', () => {
    expect(compararAVistaParcelado(290000, tresVezes, cdi12)).toMatchObject({ maisBarato: 'avista', diferenca: 7189 })
  })

  it('CDI zero e sem juros: empate; com juros, à vista ganha pela diferença exata', () => {
    expect(compararAVistaParcelado(300000, tresVezes, cdiZero)).toMatchObject({ maisBarato: 'empate', diferenca: 0 })
    expect(compararAVistaParcelado(280000, tresVezes, cdiZero)).toMatchObject({ maisBarato: 'avista', diferenca: 20000 })
  })

  it('rejeita preço à vista inválido e parcelas inválidas', () => {
    expect(() => compararAVistaParcelado(0, tresVezes, cdi12)).toThrow()
    expect(() => compararAVistaParcelado(100.5, tresVezes, cdi12)).toThrow()
    expect(() => compararAVistaParcelado(300000, { ...tresVezes, valorTotal: 2 }, cdi12)).toThrow()
  })
})
