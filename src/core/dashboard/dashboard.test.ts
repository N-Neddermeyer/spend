import { describe, expect, it } from 'vitest'
import type { Fluxo } from '../../shared/schemas/dashboard'
import type { Parcelado } from '../../shared/schemas/parcelados'
import { INSS_2026, IRRF_2025_05, IRRF_2026 } from '../impostos/tabelas-2026.fixture'
import { somar } from '../money'
import { calcularSalarioLiquido } from '../renda/renda'
import { fluxoDoMes, itensDoMes, MAXIMO_DE_RAMOS } from './fluxo'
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

// `satisfies`: os parcelados continuam com id e descrição (os ramos do fluxo usam).
const dados = {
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
} satisfies DadosFinanceiros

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
    exigirFluxoConsistente(fluxoDoMes(resumoDoMes(cenario, competencia), itensDoMes(cenario, competencia)))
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

  describe('ramos de Gastos fixos e Parcelas', () => {
    const tv = { ...notebook, id: 2, descricao: 'TV', valorTotal: 300000, numParcelas: 3, dataPrimeiraParcela: '2026-10-10' }
    const comItens = {
      ...dados,
      gastosFixos: [...dados.gastosFixos, { id: 3, nome: 'Internet', valor: 12000, diaVencimento: 10, categoriaId: 1, ativo: true }],
      parcelados: [notebook, tv, { ...notebook, id: 3, descricao: 'Celular', dataPrimeiraParcela: '2027-05-05' }],
    }

    it('cada gasto ativo e cada parcela do mês vira um nó ligado ao seu grupo', () => {
      const fluxo = fluxoDoMes(resumoDoMes(comItens, '2026-10'), itensDoMes(comItens, '2026-10'))
      // Academia está inativa e o celular só começa em 2027: ficam de fora.
      expect(fluxo.ligacoes.slice(5)).toEqual([
        { de: 'gastosFixos', para: 'gastosFixos:1', valor: 150000 },
        { de: 'gastosFixos', para: 'gastosFixos:3', valor: 12000 },
        { de: 'parcelas', para: 'parcelas:2', valor: 100000 },
        { de: 'parcelas', para: 'parcelas:1', valor: 10000 },
      ])
      expect(fluxo.nos.slice(6)).toEqual([
        { id: 'gastosFixos:1', rotulo: 'Aluguel' },
        { id: 'gastosFixos:3', rotulo: 'Internet' },
        { id: 'parcelas:2', rotulo: 'TV' },
        { id: 'parcelas:1', rotulo: 'Notebook' },
      ])
      exigirFluxoConsistente(fluxo)
      expect(conservacao(fluxo)['gastosFixos']).toEqual({ entra: 162000, sai: 162000 })
    })

    // itensDoMes repete a regra do resumo: se divergirem, os ramos somem (a guarda não ramifica).
    it.each([
      ['normal', comItens, '2026-10'],
      ['sem renda', comItens, '2026-01'],
      ['quitação', { ...comItens, parcelados: [{ ...notebook, quitadoEm: '2026-10' }, tv] }, '2026-10'],
      ['depois do fim das parcelas', comItens, '2027-12'],
    ])('os itens somam os totais do resumo: %s', (_caso, cenario, competencia) => {
      const resumo = resumoDoMes(cenario, competencia)
      const itens = itensDoMes(cenario, competencia)
      expect(somar(...itens.gastosFixos.map(({ valor }) => valor))).toBe(resumo.gastosFixos)
      expect(somar(...itens.parcelas.map(({ valor }) => valor))).toBe(resumo.parcelas)
    })

    it('quitação no mês entra pelo valor quitado', () => {
      const quitado = { ...dados, parcelados: [{ ...notebook, quitadoEm: '2026-10' }] }
      const resumo = resumoDoMes(quitado, '2026-10')
      const fluxo = fluxoDoMes(resumo, itensDoMes(quitado, '2026-10'))
      // Outubro é a 6ª de 10 parcelas de R$ 100,00: quita as 5 que faltam.
      expect(resumo.parcelas).toBe(50000)
      expect(fluxo.ligacoes).toContainEqual({ de: 'parcelas', para: 'parcelas:1', valor: 50000 })
      exigirFluxoConsistente(fluxo)
    })

    it(`acima de ${MAXIMO_DE_RAMOS} itens, os maiores ficam e o resto vira "Outros"`, () => {
      const gastosFixos = Array.from({ length: 8 }, (_, n) => ({
        id: n + 1,
        nome: `Gasto ${n + 1}`,
        valor: (n + 1) * 1000,
        diaVencimento: 1,
        categoriaId: 1,
        ativo: true,
      }))
      const muitos = { ...dados, gastosFixos }
      const fluxo = fluxoDoMes(resumoDoMes(muitos, '2026-10'), itensDoMes(muitos, '2026-10'))
      const ramos = fluxo.ligacoes.filter(({ de }) => de === 'gastosFixos')
      expect(ramos).toHaveLength(MAXIMO_DE_RAMOS)
      expect(ramos.map(({ para }) => para)).toEqual(['gastosFixos:8', 'gastosFixos:7', 'gastosFixos:6', 'gastosFixos:5', 'gastosFixos:4', 'gastosFixos:outros'])
      expect(ramos.at(-1)?.valor).toBe(1000 + 2000 + 3000)
      expect(fluxo.nos.find(({ id }) => id === 'gastosFixos:outros')?.rotulo).toBe('Outros gastos fixos')
      exigirFluxoConsistente(fluxo)
    })

    it(`exatamente ${MAXIMO_DE_RAMOS} itens não criam "Outros"; empate de valor vai pelo nome`, () => {
      const gastosFixos = ['F', 'E', 'D', 'C', 'B', 'A'].map((nome, n) => ({ id: n + 1, nome, valor: 1000, diaVencimento: 1, categoriaId: 1, ativo: true }))
      const seis = { ...dados, gastosFixos }
      const fluxo = fluxoDoMes(resumoDoMes(seis, '2026-10'), itensDoMes(seis, '2026-10'))
      const nomes = fluxo.nos.filter(({ id }) => id.startsWith('gastosFixos:')).map(({ rotulo }) => rotulo)
      expect(nomes).toEqual(['A', 'B', 'C', 'D', 'E', 'F'])
    })

    it('itens que não fecham com o total do grupo não ramificam (o nó não conservaria)', () => {
      const resumo = resumoDoMes(dados, '2026-10')
      const errados = { gastosFixos: [{ id: 1, nome: 'Aluguel', valor: 1 }], parcelas: [] }
      expect(fluxoDoMes(resumo, errados)).toEqual(fluxoDoMes(resumo))
    })

    it('sem tabela de imposto continua vazio, mesmo com itens', () => {
      const semTabela = { ...comItens, tabelasIrrf: [] }
      expect(fluxoDoMes(resumoDoMes(semTabela, '2026-10'), itensDoMes(semTabela, '2026-10'))).toEqual({ nos: [], ligacoes: [] })
    })

    it('sem renda: o déficit cobre o líquido e os gastos ainda ramificam', () => {
      const fluxo = fluxoDoMes(resumoDoMes(dados, '2026-01'), itensDoMes(dados, '2026-01'))
      expect(fluxo.ligacoes).toEqual([
        { de: 'deficit', para: 'liquido', valor: 150000 },
        { de: 'liquido', para: 'gastosFixos', valor: 150000 },
        { de: 'gastosFixos', para: 'gastosFixos:1', valor: 150000 },
      ])
    })
  })
})
