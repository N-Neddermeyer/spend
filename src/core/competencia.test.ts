import { describe, expect, it } from 'vitest'
import {
  competenciaDe,
  ehCompetencia,
  formatarCompetencia,
  formatarCompetenciaCurta,
  formatarData,
  mesesEntre,
  somarMeses,
} from './competencia'

describe('competência', () => {
  it('extrai a competência de uma data ISO', () => {
    expect(competenciaDe('2026-09-29')).toBe('2026-09')
    expect(() => competenciaDe('29/09/2026')).toThrow()
    expect(() => competenciaDe('2026-13-01')).toThrow()
    expect(() => competenciaDe('2026-02-31')).toThrow()
    expect(() => competenciaDe('2026-04-31')).toThrow()
    expect(() => competenciaDe('2027-02-29')).toThrow()
    expect(competenciaDe('2028-02-29')).toBe('2028-02')
  })

  it('valida o formato YYYY-MM', () => {
    expect(ehCompetencia('2026-01')).toBe(true)
    expect(ehCompetencia('2026-1')).toBe(false)
    expect(ehCompetencia('2026-00')).toBe(false)
  })

  it('soma meses atravessando a virada de ano', () => {
    expect(somarMeses('2026-11', 3)).toBe('2027-02')
    expect(somarMeses('2026-12', 1)).toBe('2027-01')
    expect(somarMeses('2027-01', -1)).toBe('2026-12')
    expect(somarMeses('2026-05', 0)).toBe('2026-05')
    expect(somarMeses('2026-01', 24)).toBe('2028-01')
  })

  it('conta meses entre competências', () => {
    expect(mesesEntre('2026-11', '2027-02')).toBe(3)
    expect(mesesEntre('2027-02', '2026-11')).toBe(-3)
  })

  it('formata data e competência em pt-BR', () => {
    expect(formatarData('2026-07-15')).toBe('15/07/2026')
    expect(formatarCompetencia('2026-07')).toBe('julho de 2026')
    expect(formatarCompetencia('2027-01')).toBe('janeiro de 2027')
    expect(() => formatarData('2026-02-31')).toThrow()
    expect(() => formatarCompetencia('2026-13')).toThrow()
    expect(formatarCompetenciaCurta('2026-10')).toBe('out/26')
    expect(formatarCompetenciaCurta('2027-05')).toBe('mai/27')
    expect(() => formatarCompetenciaCurta('2026-1')).toThrow()
  })

  it('rejeita entradas inválidas', () => {
    expect(() => somarMeses('2026-13', 1)).toThrow()
    expect(() => somarMeses('2026-01', 1.5)).toThrow()
    expect(() => mesesEntre('abc', '2026-01')).toThrow()
  })
})
