import { describe, expect, it } from 'vitest'
import { alertaDeQueda, cotacaoDefasada, diasDesde, mesmaBusca, variacaoDaMediana } from './queda'

const DEZ_POR_CENTO = 1000
const mediana = (centavos: number, consulta = 'geladeira brastemp brm54jb') => ({ mediana: centavos, consulta })

describe('diasDesde e cotacaoDefasada', () => {
  const consultada = { consultadoEm: '2026-10-01T15:00:00.000Z' }

  it('conta dias inteiros e vira defasada a partir de N dias', () => {
    expect(diasDesde(consultada, new Date('2026-10-21T14:59:59.999Z'))).toBe(19)
    expect(cotacaoDefasada(consultada, new Date('2026-10-21T14:59:59.999Z'), 20)).toBe(false)
    expect(cotacaoDefasada(consultada, new Date('2026-10-21T15:00:00.000Z'), 20)).toBe(true)
  })

  it('atravessa a virada do ano', () => {
    expect(diasDesde({ consultadoEm: '2026-12-25T12:00:00.000Z' }, new Date('2027-01-14T12:00:00.000Z'))).toBe(20)
  })

  it('consulta no futuro (relógio) conta como hoje', () => {
    expect(diasDesde(consultada, new Date('2026-09-30T00:00:00.000Z'))).toBe(0)
  })

  it('rejeita data ou quantidade de dias inválidas', () => {
    expect(() => diasDesde({ consultadoEm: 'ontem' }, new Date())).toThrow()
    expect(() => cotacaoDefasada(consultada, new Date(), 0)).toThrow()
    expect(() => cotacaoDefasada(consultada, new Date(), 1.5)).toThrow()
  })
})

describe('variacaoDaMediana', () => {
  it('queda negativa, alta positiva, igual zero', () => {
    expect(variacaoDaMediana(mediana(100000), mediana(88000))).toBe(-1200)
    expect(variacaoDaMediana(mediana(100000), mediana(103000))).toBe(300)
    expect(variacaoDaMediana(mediana(100000), mediana(100000))).toBe(0)
  })

  it('arredonda o módulo para cima', () => {
    // 1 centavo em R$ 3.000,00 = 0,0033% → 1 ponto-base.
    expect(variacaoDaMediana(mediana(300000), mediana(299999))).toBe(-1)
  })

  it('rejeita mediana anterior não positiva', () => {
    expect(() => variacaoDaMediana(mediana(0), mediana(100))).toThrow()
  })
})

describe('alertaDeQueda', () => {
  it('no limiar exato não alerta; um centavo abaixo alerta', () => {
    expect(alertaDeQueda(mediana(100000), mediana(90000), DEZ_POR_CENTO)).toBeNull()
    expect(alertaDeQueda(mediana(100000), mediana(89999), DEZ_POR_CENTO)).toEqual({ anterior: 100000, atual: 89999, percentual: 1001 })
  })

  it('alta ou queda pequena não alerta', () => {
    expect(alertaDeQueda(mediana(100000), mediana(120000), DEZ_POR_CENTO)).toBeNull()
    expect(alertaDeQueda(mediana(100000), mediana(95000), DEZ_POR_CENTO)).toBeNull()
  })

  it('busca diferente (item refinado): não compara', () => {
    expect(alertaDeQueda(mediana(100000, 'iphone 15 pro'), mediana(50000, 'iphone 15'), DEZ_POR_CENTO)).toBeNull()
    expect(mesmaBusca(mediana(1, 'iphone 15'), mediana(2, 'iphone 15'))).toBe(true)
  })

  it('sem cotação anterior ou atual: sem alerta', () => {
    expect(alertaDeQueda(null, mediana(1), DEZ_POR_CENTO)).toBeNull()
    expect(alertaDeQueda(mediana(100000), null, DEZ_POR_CENTO)).toBeNull()
  })

  it('percentual mostrado nunca iguala o limiar quando passa', () => {
    // R$ 3.000,00 → R$ 2.699,99: 10,0003% → 10,01%.
    expect(alertaDeQueda(mediana(300000), mediana(269999), DEZ_POR_CENTO)?.percentual).toBe(1001)
  })
})
