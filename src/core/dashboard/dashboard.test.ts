import { describe, expect, it } from 'vitest'
import type { Fluxo } from '../../shared/schemas/dashboard'
import type { Parcelado } from '../../shared/schemas/parcelados'
import { INSS_2026, IRRF_2025_05, IRRF_2026 } from '../impostos/tabelas-2026.fixture'
import { calcularSalarioLiquido } from '../renda/renda'
import { fluxoDoMes } from './fluxo'
import { projecao } from './projecao'
import { resumoDoMes, type DadosFinanceiros } from './resumo'

const tabelas2026 = { inss: INSS_2026, irrf: IRRF_2026 }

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
  rendas: [
    { id: 1, vigenteDesde: '2026-01-01', salarioBruto: 600000 },
    { id: 2, vigenteDesde: '2026-11-15', salarioBruto: 700000 },
  ],
  tabelasInss: [{ tipo: 'INSS', vigenteDesde: '2026-01-01', parametros: INSS_2026 }],
  tabelasIrrf: [
    { tipo: 'IRRF', vigenteDesde: '2025-05-01', parametros: IRRF_2025_05 },
    { tipo: 'IRRF', vigenteDesde: '2026-01-01', parametros: IRRF_2026 },
  ],
  dependentes: 0,
  gastosFixos: [
    { id: 1, nome: 'Aluguel', valor: 150000, diaVencimento: 5, categoriaId: 1, ativo: true },
    { id: 2, nome: 'Academia', valor: 9000, diaVencimento: 1, categoriaId: 1, ativo: false },
  ],
  parcelados: [notebook],
}

describe('resumoDoMes', () => {
  it('líquido do salário do mês anterior − gastos fixos ativos − parcelas do mês', () => {
    expect(resumoDoMes(dados, '2026-10')).toEqual({
      competencia: '2026-10',
      competenciaDoSalario: '2026-09',
      salario: calcularSalarioLiquido(600000, 0, tabelas2026),
      aviso: null,
      liquido: 497339,
      gastosFixos: 150000,
      parcelas: 10000,
      comprometido: 160000,
      sobra: 337339,
    })
  })

  it('regime de caixa: reajuste de 15/11 chega em dezembro, não em novembro', () => {
    expect(resumoDoMes(dados, '2026-11').salario?.salarioBruto).toBe(600000)
    const dezembro = resumoDoMes(dados, '2026-12')
    expect(dezembro.salario?.salarioBruto).toBe(700000)
    expect(dezembro.liquido).toBe(calcularSalarioLiquido(700000, 0, tabelas2026).liquido)
  })

  // INSS de 2025 fictício e diferente do de 2026, para provar qual tabela foi usada.
  const INSS_2025_FICTICIO = {
    faixas: [
      { ate: 151800, aliquotaPontosBase: 750 },
      { ate: 279388, aliquotaPontosBase: 900 },
      { ate: 419083, aliquotaPontosBase: 1200 },
      { ate: 815741, aliquotaPontosBase: 1400 },
    ],
  }
  const comDezembro: DadosFinanceiros = {
    ...dados,
    rendas: [{ id: 9, vigenteDesde: '2025-12-01', salarioBruto: 500000 }],
    tabelasInss: [...dados.tabelasInss, { tipo: 'INSS', vigenteDesde: '2025-01-01', parametros: INSS_2025_FICTICIO }],
  }

  it('virada do ano: INSS pela tabela do mês trabalhado, IRRF pela do pagamento (redutor de 2026)', () => {
    const janeiro = resumoDoMes(comDezembro, '2026-01')
    expect(janeiro.competenciaDoSalario).toBe('2025-12')
    // 113,85 + 114,8292 + 167,634 + 113,2838 = 509,597 (tabela de 2025); com a de 2026 seria 501,51.
    expect(janeiro.salario?.inss).toBe(50960)
    expect(janeiro.salario?.irrf).toMatchObject({ impostoTabela: 31289, reducao: 31289, irrf: 0 })
  })

  it('só com as tabelas de 2026, janeiro avisa falta da tabela INSS do mês trabalhado (dez/2025)', () => {
    const soTabelas2026 = { ...comDezembro, tabelasInss: dados.tabelasInss }
    expect(resumoDoMes(soTabelas2026, '2026-01').aviso).toEqual({ tipo: 'sem-tabela', imposto: 'INSS' })
  })

  it('avisa quando falta renda ou tabela, mantendo o comprometido', () => {
    expect(resumoDoMes(dados, '2026-01')).toMatchObject({
      aviso: { tipo: 'sem-renda' },
      salario: null,
      liquido: 0,
      parcelas: 0,
      comprometido: 150000,
      sobra: -150000,
    })
    const semInss = { ...dados, tabelasInss: [] }
    expect(resumoDoMes(semInss, '2026-10').aviso).toEqual({ tipo: 'sem-tabela', imposto: 'INSS' })
    const semIrrf = { ...dados, tabelasIrrf: [] }
    expect(resumoDoMes(semIrrf, '2026-10').aviso).toEqual({ tipo: 'sem-tabela', imposto: 'IRRF' })
  })

  it('rejeita competência inválida', () => {
    expect(() => resumoDoMes(dados, '2026-13')).toThrow()
  })
})

describe('projecao', () => {
  it('12 meses a partir do início, com reajuste futuro e fim das parcelas', () => {
    const meses = projecao(dados, '2026-10')
    expect(meses.map((mes) => mes.competencia)).toEqual([
      '2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-03',
      '2027-04', '2027-05', '2027-06', '2027-07', '2027-08', '2027-09',
    ])
    expect(meses.map((mes) => mes.parcelas)).toEqual([10000, 10000, 10000, 10000, 10000, 0, 0, 0, 0, 0, 0, 0])

    const [outubro, , dezembro, , fevereiro, marco] = meses
    expect(dezembro!.liquido).toBeGreaterThan(outubro!.liquido)
    expect(marco!.sobra - fevereiro!.sobra).toBe(10000)
  })

  it('quitação antecipada concentra o saldo no mês e zera os seguintes', () => {
    const quitado = { ...dados, parcelados: [{ ...dados.parcelados[0]!, quitadoEm: '2026-11' }] }
    expect(projecao(quitado, '2026-10', 3).map((mes) => mes.parcelas)).toEqual([10000, 40000, 0])
  })

  it('rejeita quantidade de meses inválida', () => {
    expect(() => projecao(dados, '2026-10', 0)).toThrow()
    expect(() => projecao(dados, '2026-10', 1.5)).toThrow()
  })
})

describe('fluxoDoMes', () => {
  function conservacao(fluxo: Fluxo) {
    const soma = (filtro: (ligacao: Fluxo['ligacoes'][number]) => boolean) =>
      fluxo.ligacoes.filter(filtro).reduce((total, ligacao) => total + ligacao.valor, 0)
    return Object.fromEntries(
      fluxo.nos.map(({ id }) => [id, { entra: soma((l) => l.para === id), sai: soma((l) => l.de === id) }]),
    )
  }

  // Todo nó intermediário (com entrada e saída) conserva; toda ligação aponta para nós existentes.
  function exigirFluxoConsistente(fluxo: Fluxo) {
    const ids = new Set(fluxo.nos.map(({ id }) => id))
    for (const { de, para, valor } of fluxo.ligacoes) {
      expect(ids.has(de) && ids.has(para)).toBe(true)
      expect(valor).toBeGreaterThan(0)
    }
    for (const { entra, sai } of Object.values(conservacao(fluxo))) {
      if (entra > 0 && sai > 0) expect(entra).toBe(sai)
    }
  }

  it.each([
    ['normal', dados, '2026-10'],
    ['sobra negativa', { ...dados, gastosFixos: [{ ...dados.gastosFixos[0]!, valor: 600000 }] }, '2026-10'],
    ['sem renda', dados, '2026-01'],
    ['quitação no mês', { ...dados, parcelados: [{ ...dados.parcelados[0]!, quitadoEm: '2026-10' }] }, '2026-10'],
  ])('conserva em todos os nós: %s', (_caso, cenario, competencia) => {
    exigirFluxoConsistente(fluxoDoMes(resumoDoMes(cenario, competencia)))
  })

  it('sem tabela de imposto o fluxo fica vazio (líquido desconhecido não é déficit)', () => {
    expect(fluxoDoMes(resumoDoMes({ ...dados, tabelasIrrf: [] }, '2026-10'))).toEqual({ nos: [], ligacoes: [] })
  })

  it('Bruto → Impostos/Líquido → Gastos/Parcelas/Sobra, com as somas fechando', () => {
    const resumo = resumoDoMes(dados, '2026-10')
    const fluxo = fluxoDoMes(resumo)
    expect(fluxo.nos.map(({ id }) => id)).toEqual(['bruto', 'impostos', 'liquido', 'gastosFixos', 'parcelas', 'sobra'])
    expect(fluxo.ligacoes).toEqual([
      { de: 'bruto', para: 'impostos', valor: 600000 - 497339 },
      { de: 'bruto', para: 'liquido', valor: 497339 },
      { de: 'liquido', para: 'gastosFixos', valor: 150000 },
      { de: 'liquido', para: 'parcelas', valor: 10000 },
      { de: 'liquido', para: 'sobra', valor: 337339 },
    ])
    expect(conservacao(fluxo)['liquido']).toEqual({ entra: 497339, sai: 497339 })
    expect(conservacao(fluxo)['bruto']!.sai).toBe(600000)
  })

  it('sobra negativa vira um nó Déficit entrando no Líquido, sem quebrar a estrutura', () => {
    const apertado = { ...dados, gastosFixos: [{ ...dados.gastosFixos[0]!, valor: 600000 }] }
    const fluxo = fluxoDoMes(resumoDoMes(apertado, '2026-10'))
    const deficit = 600000 + 10000 - 497339
    expect(fluxo.ligacoes).toContainEqual({ de: 'deficit', para: 'liquido', valor: deficit })
    expect(fluxo.nos.map(({ id }) => id)).not.toContain('sobra')
    expect(conservacao(fluxo)['liquido']).toEqual({ entra: 497339 + deficit, sai: 610000 })
  })

  it('sem renda: só déficit cobrindo o comprometido; sem nada: fluxo vazio', () => {
    const semRenda = fluxoDoMes(resumoDoMes(dados, '2026-01'))
    // Janeiro/2026: sem salário recebido e o notebook ainda não começou (1ª parcela em maio).
    expect(semRenda.nos.map(({ id }) => id)).toEqual(['liquido', 'deficit', 'gastosFixos'])
    expect(semRenda.ligacoes).toEqual([
      { de: 'deficit', para: 'liquido', valor: 150000 },
      { de: 'liquido', para: 'gastosFixos', valor: 150000 },
    ])
    const vazio = { ...dados, rendas: [], gastosFixos: [], parcelados: [] }
    expect(fluxoDoMes(resumoDoMes(vazio, '2026-10'))).toEqual({ nos: [], ligacoes: [] })
  })
})
