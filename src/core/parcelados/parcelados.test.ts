import { describe, expect, it } from 'vitest'
import { novoParceladoSchema } from '../../shared/schemas/parcelados'
import { somar } from '../money'
import {
  cronograma,
  cronogramaOriginal,
  parcelaNaCompetencia,
  situacaoNaCompetencia,
  totalDeParcelasNaCompetencia,
  ultimaCompetencia,
} from './parcelados'

// R$ 1.000,00 em 3x a partir de 10/11/2026: atravessa a virada do ano.
const geladeira = { valorTotal: 100000, numParcelas: 3, dataPrimeiraParcela: '2026-11-10' }
// R$ 1.000,00 em 10x a partir de 05/2026.
const notebook = { valorTotal: 100000, numParcelas: 10, dataPrimeiraParcela: '2026-05-05' }

describe('cronograma', () => {
  it('uma parcela por mês, resto dos centavos na primeira', () => {
    expect(cronograma(geladeira)).toEqual([
      { numero: 1, competencia: '2026-11', valor: 33334, quitacao: false },
      { numero: 2, competencia: '2026-12', valor: 33333, quitacao: false },
      { numero: 3, competencia: '2027-01', valor: 33333, quitacao: false },
    ])
  })

  it('a soma das parcelas é sempre o valor total exato', () => {
    for (const [valorTotal, numParcelas] of [
      [100000, 3],
      [99999, 12],
      [123457, 10],
      [1, 1],
      [12000000, 120],
    ] as const) {
      const parcelas = cronograma({ valorTotal, numParcelas, dataPrimeiraParcela: '2026-01-31' })
      expect(parcelas).toHaveLength(numParcelas)
      expect(somar(...parcelas.map((parcela) => parcela.valor))).toBe(valorTotal)
    }
  })

  it('compra à vista é uma parcela única no mês da compra', () => {
    expect(cronograma({ valorTotal: 50000, numParcelas: 1, dataPrimeiraParcela: '2026-10-02' })).toEqual([
      { numero: 1, competencia: '2026-10', valor: 50000, quitacao: false },
    ])
  })
})

describe('quitação antecipada (D27)', () => {
  const quitado = { ...notebook, quitadoEm: '2026-08' }

  it('paga o saldo restante inteiro no mês da quitação e encerra', () => {
    const parcelas = cronograma(quitado)
    expect(parcelas.map(({ numero, competencia, valor, quitacao }) => [numero, competencia, valor, quitacao])).toEqual([
      [1, '2026-05', 10000, false],
      [2, '2026-06', 10000, false],
      [3, '2026-07', 10000, false],
      [4, '2026-08', 70000, true],
    ])
    expect(somar(...parcelas.map((parcela) => parcela.valor))).toBe(notebook.valorTotal)
    expect(ultimaCompetencia(quitado)).toBe('2026-08')
  })

  it('meses anteriores à quitação não mudam; depois dela não há parcela', () => {
    expect(parcelaNaCompetencia(quitado, '2026-07')).toEqual(parcelaNaCompetencia(notebook, '2026-07'))
    expect(parcelaNaCompetencia(quitado, '2026-09')).toBeNull()
    expect(totalDeParcelasNaCompetencia([quitado], '2027-01')).toBe(0)
  })

  it('quitar na 1ª parcela vira pagamento único; quitar depois do fim não muda nada', () => {
    expect(cronograma({ ...notebook, quitadoEm: '2026-05' })).toEqual([
      { numero: 1, competencia: '2026-05', valor: 100000, quitacao: true },
    ])
    expect(cronograma({ ...notebook, quitadoEm: '2027-12' })).toEqual(cronogramaOriginal(notebook))
  })

  it('cronograma original continua disponível', () => {
    expect(cronogramaOriginal(quitado)).toHaveLength(10)
  })
})

describe('ultimaCompetencia', () => {
  it('fica correta na virada de ano', () => {
    expect(ultimaCompetencia(geladeira)).toBe('2027-01')
    expect(ultimaCompetencia({ ...geladeira, numParcelas: 14 })).toBe('2027-12')
    expect(ultimaCompetencia({ ...geladeira, numParcelas: 15 })).toBe('2028-01')
  })
})

describe('parcelaNaCompetencia', () => {
  it('primeira, intermediária e última parcela', () => {
    expect(parcelaNaCompetencia(geladeira, '2026-11')).toMatchObject({ numero: 1, competencia: '2026-11', valor: 33334 })
    expect(parcelaNaCompetencia(geladeira, '2026-12')?.numero).toBe(2)
    expect(parcelaNaCompetencia(geladeira, '2027-01')).toMatchObject({ numero: 3, valor: 33333 })
  })

  it('fora do período não há parcela', () => {
    expect(parcelaNaCompetencia(geladeira, '2026-10')).toBeNull()
    expect(parcelaNaCompetencia(geladeira, '2027-02')).toBeNull()
  })
})

describe('situacaoNaCompetencia', () => {
  it('progresso "n/total" e saldo, contando a parcela do mês como restante', () => {
    expect(situacaoNaCompetencia(notebook, '2026-07')).toEqual({
      parcelaAtual: 3,
      parcelasPagas: 2,
      parcelasRestantes: 8,
      saldoRestante: 80000,
      encerrado: false,
    })
  })

  it('antes do início, depois do fim e após quitação', () => {
    expect(situacaoNaCompetencia(geladeira, '2026-10')).toEqual({
      parcelaAtual: null,
      parcelasPagas: 0,
      parcelasRestantes: 3,
      saldoRestante: 100000,
      encerrado: false,
    })
    expect(situacaoNaCompetencia(geladeira, '2027-01')).toMatchObject({ parcelaAtual: 3, encerrado: false })
    expect(situacaoNaCompetencia(geladeira, '2027-02')).toEqual({
      parcelaAtual: null,
      parcelasPagas: 3,
      parcelasRestantes: 0,
      saldoRestante: 0,
      encerrado: true,
    })
    expect(situacaoNaCompetencia({ ...notebook, quitadoEm: '2026-08' }, '2026-09')).toMatchObject({
      parcelasRestantes: 0,
      saldoRestante: 0,
      encerrado: true,
    })
  })
})

describe('totalDeParcelasNaCompetencia', () => {
  it('soma a parcela de cada compra que vence no mês; depois do fim retorna 0', () => {
    const celular = { valorTotal: 240000, numParcelas: 12, dataPrimeiraParcela: '2026-06-05' }
    expect(totalDeParcelasNaCompetencia([geladeira, celular], '2026-12')).toBe(33333 + 20000)
    expect(totalDeParcelasNaCompetencia([geladeira, celular], '2027-05')).toBe(20000)
    expect(totalDeParcelasNaCompetencia([geladeira, celular], '2027-06')).toBe(0)
    expect(totalDeParcelasNaCompetencia([], '2026-12')).toBe(0)
  })
})

describe('entradas inválidas', () => {
  it('rejeita competência ou data inválidas', () => {
    expect(() => parcelaNaCompetencia(geladeira, '2026-13')).toThrow()
    expect(() => situacaoNaCompetencia(geladeira, '26-12')).toThrow()
    expect(() => cronograma({ ...geladeira, dataPrimeiraParcela: '2026-02-30' })).toThrow()
    expect(() => cronograma({ ...geladeira, quitadoEm: '2026-1' })).toThrow()
  })

  it('o core recusa valores e quantidades impossíveis em todas as funções', () => {
    for (const invalido of [{ valorTotal: 1000.5 }, { numParcelas: 0 }, { numParcelas: 2.5 }, { valorTotal: 2 }]) {
      const parcelado = { ...geladeira, ...invalido }
      expect(() => cronograma(parcelado)).toThrow()
      expect(() => ultimaCompetencia(parcelado)).toThrow()
      expect(() => parcelaNaCompetencia(parcelado, '2026-11')).toThrow()
    }
  })

  it.each([
    ['valor fracionário', { valorTotal: 1000.5 }],
    ['zero parcelas', { numParcelas: 0 }],
    ['mais de 120 parcelas', { numParcelas: 121 }],
    ['parcela abaixo de um centavo', { valorTotal: 2, numParcelas: 3 }],
    ['descrição vazia', { descricao: '  ' }],
    ['data inexistente', { dataPrimeiraParcela: '2026-02-30' }],
    ['quitação antes da 1ª parcela', { quitadoEm: '2026-10' }],
    ['quitação fora do formato', { quitadoEm: '2026-1' }],
  ])('schema rejeita %s', (_caso, invalido) => {
    const valido = { descricao: 'Geladeira', ...geladeira }
    expect(novoParceladoSchema.safeParse(valido).success).toBe(true)
    expect(novoParceladoSchema.safeParse({ ...valido, quitadoEm: '2026-12' }).success).toBe(true)
    expect(novoParceladoSchema.safeParse({ ...valido, ...invalido }).success).toBe(false)
  })
})
