import { describe, expect, it } from 'vitest'
import type { ResumoMes } from '../../shared/schemas/dashboard'
import type { Parcelado } from '../../shared/schemas/parcelados'
import { projecao } from '../dashboard/projecao'
import type { DadosFinanceiros } from '../dashboard/resumo'
import { INSS_2026, IRRF_2026 } from '../impostos/tabelas-2026.fixture'
import { primeiroMesNegativo, simularCompra } from './simulacao'

// Líquido de R$ 4.973,39 a partir de 2026-02, aluguel de R$ 1.500,00 e notebook de
// R$ 100,00/mês até 2027-02: sobra de R$ 3.373,39 em 2026-10.
const notebook: Parcelado = {
  id: 1,
  descricao: 'Notebook',
  valorTotal: 100000,
  numParcelas: 10,
  dataPrimeiraParcela: '2026-05-05',
  origemWishlistId: null,
  quitadoEm: null,
}

const dados: DadosFinanceiros = {
  rendas: [{ id: 1, vigenteDesde: '2026-01-01', salarioBruto: 600000 }],
  tabelasInss: [{ tipo: 'INSS', vigenteDesde: '2026-01-01', parametros: INSS_2026 }],
  tabelasIrrf: [{ tipo: 'IRRF', vigenteDesde: '2026-01-01', parametros: IRRF_2026 }],
  dependentes: 0,
  gastosFixos: [{ id: 1, nome: 'Aluguel', valor: 150000, diaVencimento: 5, categoriaId: 1, ativo: true }],
  parcelados: [notebook],
}

const SOBRA_DE_OUTUBRO = 337339

// Sem CDI e sem limite: só a projeção (as opções da T-24 têm testes próprios abaixo).
const SEM_CONFIG = { financas: { cdiAnual: null, percentualDoCdi: 10_000, limiteParcelas: null }, precoAVista: null }

// Quanto a compra tirou da sobra de cada mês.
function impacto({ antes, depois }: { antes: ResumoMes[]; depois: ResumoMes[] }): number[] {
  return antes.map((mes, indice) => mes.sobra - (depois[indice]?.sobra ?? 0))
}

describe('simularCompra', () => {
  it('antes é a projeção de sempre; à vista pesa só no mês da compra', () => {
    const simulacao = simularCompra(dados, { valorTotal: 300000, numParcelas: 1, dataPrimeiraParcela: '2026-11-10' }, '2026-10', SEM_CONFIG)
    expect(simulacao.antes).toEqual(projecao(dados, '2026-10'))
    expect(simulacao.depois).toHaveLength(12)
    expect(impacto(simulacao)).toEqual([0, 300000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    expect(simulacao.depois[1]).toMatchObject({ competencia: '2026-11', parcelas: 310000, sobra: SOBRA_DE_OUTUBRO - 300000 })
    expect(simulacao).toMatchObject({ primeiroNegativoAntes: null, primeiroNegativoDepois: null, mesesSemTabela: [] })
  })

  it('lista os meses sem tabela de imposto, em que a sobra é desconhecida', () => {
    const semTabelas = { ...dados, tabelasInss: [] }
    const simulacao = simularCompra(semTabelas, { valorTotal: 100, numParcelas: 1, dataPrimeiraParcela: '2026-10-01' }, '2026-10', SEM_CONFIG)
    expect(simulacao.mesesSemTabela).toHaveLength(12)
    expect(simulacao.mesesSemTabela[0]).toBe('2026-10')
    expect(simulacao.primeiroNegativoDepois).toBeNull()
  })

  it('aponta o primeiro mês que ficaria negativo', () => {
    const simulacao = simularCompra(dados, { valorTotal: 500000, numParcelas: 1, dataPrimeiraParcela: '2026-12-01' }, '2026-10', SEM_CONFIG)
    expect(simulacao.depois[2]?.sobra).toBe(SOBRA_DE_OUTUBRO - 500000)
    expect(simulacao).toMatchObject({ primeiroNegativoAntes: null, primeiroNegativoDepois: '2026-12' })
  })

  it('sobra zerada não é negativa (limite exato)', () => {
    const simulacao = simularCompra(
      dados,
      { valorTotal: SOBRA_DE_OUTUBRO, numParcelas: 1, dataPrimeiraParcela: '2026-10-19' },
      '2026-10', SEM_CONFIG)
    expect(simulacao.depois[0]?.sobra).toBe(0)
    expect(simulacao.primeiroNegativoDepois).toBeNull()
  })

  it('parcelado atravessa a virada do ano e sai da janela de 12 meses', () => {
    // 12× de R$ 1.000,00 de 2026-12 a 2027-11; a janela vai de 2026-10 a 2027-09.
    const simulacao = simularCompra(dados, { valorTotal: 1200000, numParcelas: 12, dataPrimeiraParcela: '2026-12-05' }, '2026-10', SEM_CONFIG)
    expect(impacto(simulacao)).toEqual([0, 0, ...Array<number>(10).fill(100000)])
    // Março de 2027: o notebook já acabou e a compra continua.
    expect(simulacao.depois[5]).toMatchObject({ competencia: '2027-03', parcelas: 100000 })
  })

  it('resto dos centavos na 1ª parcela e soma exata na janela', () => {
    const simulacao = simularCompra(dados, { valorTotal: 100001, numParcelas: 3, dataPrimeiraParcela: '2026-10-01' }, '2026-10', SEM_CONFIG)
    expect(impacto(simulacao).slice(0, 4)).toEqual([33335, 33333, 33333, 0])
  })

  it('compra que começou antes do início: só as parcelas restantes entram', () => {
    const simulacao = simularCompra(dados, { valorTotal: 60000, numParcelas: 6, dataPrimeiraParcela: '2026-07-15' }, '2026-10', SEM_CONFIG)
    expect(impacto(simulacao).slice(0, 4)).toEqual([10000, 10000, 10000, 0])
  })

  it('não altera os dados recebidos', () => {
    const parcelados = [...dados.parcelados]
    simularCompra(dados, { valorTotal: 1000, numParcelas: 1, dataPrimeiraParcela: '2026-10-01' }, '2026-10', SEM_CONFIG)
    expect(dados.parcelados).toEqual(parcelados)
  })

  it('rejeita compra, início ou quantidade de meses inválidos', () => {
    const avista = { valorTotal: 1000, numParcelas: 1, dataPrimeiraParcela: '2026-10-01' }
    expect(() => simularCompra(dados, { ...avista, valorTotal: 2, numParcelas: 3 }, '2026-10', SEM_CONFIG)).toThrow()
    expect(() => simularCompra(dados, { ...avista, valorTotal: 10.5 }, '2026-10', SEM_CONFIG)).toThrow()
    expect(() => simularCompra(dados, avista, '2026-13', SEM_CONFIG)).toThrow()
    expect(() => simularCompra(dados, avista, '2026-10', { ...SEM_CONFIG, meses: 0 })).toThrow()
  })
})

describe('simularCompra: limite e à vista × parcelado (T-24)', () => {
  const cdi12 = { cdiAnual: 1200, percentualDoCdi: 10_000 }
  const tresVezes = { valorTotal: 300000, numParcelas: 3, dataPrimeiraParcela: '2026-11-10' }

  it('aponta o primeiro mês em que as parcelas passam do limite', () => {
    // Limite de 10% do líquido (R$ 497,34): notebook (R$ 100) + R$ 500/mês a partir de dez.
    const opcoes = { ...SEM_CONFIG, financas: { ...SEM_CONFIG.financas, limiteParcelas: 1000 } }
    const compra = { valorTotal: 600000, numParcelas: 12, dataPrimeiraParcela: '2026-12-05' }
    const simulacao = simularCompra(dados, compra, '2026-10', opcoes)
    expect(simulacao).toMatchObject({ limiteParcelas: 1000, primeiroAcimaDoLimiteAntes: null, primeiroAcimaDoLimiteDepois: '2026-12' })
    expect(simularCompra(dados, compra, '2026-10', SEM_CONFIG).primeiroAcimaDoLimiteDepois).toBeNull()
  })

  it('distingue o mês que já passava do limite sem a compra', () => {
    // Limite de 1%: o notebook (R$ 100 de R$ 4.973,39 = 2,01%) já passa em outubro.
    const opcoes = { ...SEM_CONFIG, financas: { ...SEM_CONFIG.financas, limiteParcelas: 100 } }
    const compra = { valorTotal: 600000, numParcelas: 12, dataPrimeiraParcela: '2026-12-05' }
    const simulacao = simularCompra(dados, compra, '2026-10', opcoes)
    expect(simulacao).toMatchObject({ primeiroAcimaDoLimiteAntes: '2026-10', primeiroAcimaDoLimiteDepois: '2026-10' })
  })

  it('compara só compra parcelada; sem CDI pede o CDI', () => {
    expect(simularCompra(dados, { ...tresVezes, numParcelas: 1 }, '2026-10', SEM_CONFIG).comparacao).toBeNull()
    expect(simularCompra(dados, tresVezes, '2026-10', SEM_CONFIG).comparacao).toEqual({ tipo: 'sem-cdi' })
  })

  it('com CDI: usa o preço à vista informado, ou o total (sem juros)', () => {
    const financas = { ...SEM_CONFIG.financas, cdiAnual: 1200 }
    const comPreco = simularCompra(dados, tresVezes, '2026-10', { financas, precoAVista: 290000 })
    expect(comPreco.comparacao).toEqual({
      tipo: 'ok',
      rendimento: cdi12,
      precoAVista: 290000,
      totalParcelado: 300000,
      valorPresente: 297189,
      maisBarato: 'avista',
      diferenca: 7189,
    })
    const semPreco = simularCompra(dados, tresVezes, '2026-10', { financas, precoAVista: null })
    expect(semPreco.comparacao).toMatchObject({ precoAVista: 300000, maisBarato: 'parcelado', diferenca: 2811 })
  })
})

describe('primeiroMesNegativo', () => {
  it('ignora mês sem tabela de imposto (sobra fictícia) e acha o seguinte', () => {
    // Salário de dezembro/2025 pago em janeiro, sem tabela de INSS de 2025: sobra = −comprometido.
    const comDezembro = { ...dados, rendas: [{ id: 1, vigenteDesde: '2025-12-01', salarioBruto: 600000 }] }
    const meses = projecao(comDezembro, '2026-01', 3)
    expect(meses[0]).toMatchObject({ aviso: { tipo: 'sem-tabela' } })
    expect(meses[0]?.sobra).toBeLessThan(0)
    expect(primeiroMesNegativo(meses)).toBeNull()
    const comDeficit = meses.map((mes, indice) => (indice === 2 ? { ...mes, sobra: -1 } : mes))
    expect(primeiroMesNegativo(comDeficit)).toBe('2026-03')
  })

  it('sem renda o mês conta como negativo (o comprometido continua)', () => {
    const semRenda = { ...dados, rendas: [] }
    expect(primeiroMesNegativo(projecao(semRenda, '2026-10'))).toBe('2026-10')
  })

  it('lista vazia: nenhum mês negativo', () => {
    expect(primeiroMesNegativo([])).toBeNull()
  })
})
