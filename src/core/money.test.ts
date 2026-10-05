import { describe, expect, it } from 'vitest'
import {
  dividir,
  dividirArredondando,
  formatarParaEdicao,
  formatarPercentual,
  formatarReais,
  parseReais,
  somar,
} from './money'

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

describe('formatarParaEdicao', () => {
  it('formata sem símbolo e volta ao mesmo valor pelo parse', () => {
    expect(formatarParaEdicao(150000)).toBe('1.500,00')
    expect(formatarParaEdicao(5)).toBe('0,05')
    for (const valor of [0, 1, 99, 123456, 100000000]) expect(parseReais(formatarParaEdicao(valor))).toBe(valor)
  })

  it('rejeita valor que não é centavo inteiro', () => {
    expect(() => formatarParaEdicao(1.5)).toThrow()
  })
})

describe('formatarPercentual', () => {
  it('formata a fração em pt-BR com até uma casa', () => {
    expect(formatarPercentual(150000, 497339)).toBe('30,2%')
    expect(formatarPercentual(497339, 497339)).toBe('100%')
    expect(formatarPercentual(0, 100)).toBe('0%')
  })

  it('sem total positivo não há percentual (evita divisão por zero)', () => {
    expect(formatarPercentual(100, 0)).toBeNull()
    expect(formatarPercentual(100, -5)).toBeNull()
  })

  it('rejeita valores que não são centavos inteiros', () => {
    expect(() => formatarPercentual(1.5, 100)).toThrow()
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

describe('dividirArredondando', () => {
  it('arredonda meio para cima', () => {
    expect(dividirArredondando(121575, 1000)).toBe(122)
    expect(dividirArredondando(121574, 1000)).toBe(122)
    expect(dividirArredondando(121499, 1000)).toBe(121)
    expect(dividirArredondando(15, 10)).toBe(2)
    expect(dividirArredondando(14, 10)).toBe(1)
    expect(dividirArredondando(0, 7)).toBe(0)
    expect(dividirArredondando(30, 10)).toBe(3)
  })

  it('não estoura perto do maior inteiro seguro', () => {
    expect(dividirArredondando(Number.MAX_SAFE_INTEGER, 10)).toBe(900719925474099)
    expect(dividirArredondando(Number.MAX_SAFE_INTEGER - 1, 2)).toBe(4503599627370495)
  })

  it('rejeita entradas inválidas', () => {
    expect(() => dividirArredondando(-1, 10)).toThrow()
    expect(() => dividirArredondando(1.5, 10)).toThrow()
    expect(() => dividirArredondando(10, 0)).toThrow()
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
