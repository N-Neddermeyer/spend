import { describe, expect, it } from 'vitest'
import { totalMensalGastosFixos } from './gastos-fixos'

describe('totalMensalGastosFixos', () => {
  it('soma só os gastos ativos', () => {
    expect(
      totalMensalGastosFixos([
        { valor: 150000, ativo: true },
        { valor: 9990, ativo: true },
        { valor: 50000, ativo: false },
      ]),
    ).toBe(159990)
  })

  it('lista vazia ou só inativos dá zero', () => {
    expect(totalMensalGastosFixos([])).toBe(0)
    expect(totalMensalGastosFixos([{ valor: 10000, ativo: false }])).toBe(0)
  })

  it('rejeita valor que não é centavo inteiro', () => {
    expect(() => totalMensalGastosFixos([{ valor: 99.9, ativo: true }])).toThrow()
  })
})
