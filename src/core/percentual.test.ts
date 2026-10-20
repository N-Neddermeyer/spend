import { describe, expect, it } from 'vitest'
import { formatarPontosBase, parsePercentual } from './percentual'

describe('parsePercentual', () => {
  it('aceita vírgula decimal, até 2 casas e "%" opcional', () => {
    expect(parsePercentual('14,9')).toBe(1490)
    expect(parsePercentual('14,90')).toBe(1490)
    expect(parsePercentual(' 100 % ')).toBe(10000)
    expect(parsePercentual('0,05')).toBe(5)
    expect(parsePercentual('0')).toBe(0)
  })

  it('rejeita ponto decimal, 3 casas, negativo e texto', () => {
    for (const texto of ['14.9', '1,234', '-1', 'abc', '', '1000']) expect(() => parsePercentual(texto)).toThrow()
  })
})

describe('formatarPontosBase', () => {
  it('sem zeros à direita; sem símbolo volta para o campo', () => {
    expect(formatarPontosBase(1490)).toBe('14,9%')
    expect(formatarPontosBase(10000)).toBe('100%')
    expect(formatarPontosBase(1525, false)).toBe('15,25')
    expect(parsePercentual(formatarPontosBase(1525, false))).toBe(1525)
  })

  it('rejeita fração', () => {
    expect(() => formatarPontosBase(14.5)).toThrow()
  })
})
