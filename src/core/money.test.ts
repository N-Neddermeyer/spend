import { describe, expect, it } from 'vitest'
import { dividir, formatarReais, parseReais, somar } from './money'

const NBSP = String.fromCharCode(0xa0)

describe('parseReais', () => {
  it.each([
    ['1234,5', 123450],
    ['1.234,50', 123450],
    ['R$ 1.234,50', 123450],
    [`R$${NBSP}1.234,56`, 123456],
    ['0,01', 1],
    ['1234', 123400],
    ['1.000.000,00', 100000000],
  ])('"%s" vira %i centavos', (texto, esperado) => {
    expect(parseReais(texto)).toBe(esperado)
  })

  it.each(['', 'abc', '1,234', '1.23,00', '-10,00', '1.2345', '1 234,50', '99999999999999999'])('rejeita "%s"', (texto) => {
    expect(() => parseReais(texto)).toThrow()
  })
})

describe('formatarReais', () => {
  it('formata centavos em BRL', () => {
    expect(formatarReais(123456)).toBe(`R$${NBSP}1.234,56`)
    expect(formatarReais(0)).toBe(`R$${NBSP}0,00`)
    expect(formatarReais(-500)).toBe(`-R$${NBSP}5,00`)
  })

  it('rejeita valor que não é centavo inteiro', () => {
    expect(() => formatarReais(10.5)).toThrow()
  })
})

describe('somar', () => {
  it('soma centavos', () => {
    expect(somar(10, 20, 30)).toBe(60)
    expect(somar()).toBe(0)
  })

  it('rejeita float', () => {
    expect(() => somar(10, 0.1)).toThrow()
  })
})

describe('dividir', () => {
  it('deixa o resto na primeira parte', () => {
    expect(dividir(100000, 3)).toEqual([33334, 33333, 33333])
    expect(dividir(100001, 3)).toEqual([33335, 33333, 33333])
  })

  it('divisão exata e parte única', () => {
    expect(dividir(90000, 3)).toEqual([30000, 30000, 30000])
    expect(dividir(12345, 1)).toEqual([12345])
  })

  it('a soma das partes é sempre o total', () => {
    const casos: Array<[number, number]> = [
      [1, 7],
      [99999, 12],
      [0, 5],
      [1000003, 24],
    ]
    for (const [total, partes] of casos) {
      expect(somar(...dividir(total, partes))).toBe(total)
    }
  })

  it('rejeita entradas inválidas', () => {
    expect(() => dividir(100, 0)).toThrow()
    expect(() => dividir(100, 2.5)).toThrow()
    expect(() => dividir(-100, 2)).toThrow()
    expect(() => dividir(10.5, 2)).toThrow()
  })
})
