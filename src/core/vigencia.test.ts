import { describe, expect, it } from 'vitest'
import { valorVigente } from './vigencia'

const historico = [
  { vigenteDesde: '2026-07-01', valor: 600000 },
  { vigenteDesde: '2026-01-01', valor: 500000 },
  { vigenteDesde: '2027-01-15', valor: 700000 },
]

describe('valorVigente', () => {
  it('retorna o registro mais recente que já vigora na competência', () => {
    expect(valorVigente(historico, '2026-03')?.valor).toBe(500000)
    expect(valorVigente(historico, '2026-07')?.valor).toBe(600000)
    expect(valorVigente(historico, '2026-10')?.valor).toBe(600000)
  })

  it('reajuste no meio do mês vale para a competência inteira, inclusive na virada de ano', () => {
    expect(valorVigente(historico, '2026-12')?.valor).toBe(600000)
    expect(valorVigente(historico, '2027-01')?.valor).toBe(700000)
  })

  it('retorna vazio antes do primeiro registro ou com histórico vazio', () => {
    expect(valorVigente(historico, '2025-12')).toBeUndefined()
    expect(valorVigente([], '2026-10')).toBeUndefined()
  })

  it('rejeita competência ou data inválidas', () => {
    expect(() => valorVigente(historico, '2026-7')).toThrow()
    expect(() => valorVigente([{ vigenteDesde: '01/07/2026' }], '2026-07')).toThrow()
  })
})
