import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, type Banco } from '../db/connection'
import { migrar } from '../db/migrate'
import { criarRepositorioCategorias } from '../db/repositories/categorias'
import { criarRepositorioConfig } from '../db/repositories/config'
import { criarRepositorioGastosFixos } from '../db/repositories/gastos-fixos'
import { criarRepositorioImpostos } from '../db/repositories/impostos'
import { criarRepositorioParcelados } from '../db/repositories/parcelados'
import { criarRepositorioRenda } from '../db/repositories/renda'
import { canais } from '../../shared/ipc'
import { criarHandlersDashboard } from './dashboard'

let banco: Banco
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
})
afterEach(() => banco.close())

const repositorios = () => ({
  renda: criarRepositorioRenda(banco),
  impostos: criarRepositorioImpostos(banco),
  config: criarRepositorioConfig(banco),
  gastosFixos: criarRepositorioGastosFixos(banco),
  parcelados: criarRepositorioParcelados(banco),
  transacao: <T>(fazer: () => T): T => banco.transaction(fazer)(),
})

describe('handler do dashboard', () => {
  it('junta renda, impostos oficiais, gastos fixos e parcelados do banco', async () => {
    const r = repositorios()
    r.renda.salvar({ vigenteDesde: '2026-01-01', salarioBruto: 600000 })
    const { id: categoriaId } = criarRepositorioCategorias(banco).criar({ nome: 'Moradia' })
    const aluguel = r.gastosFixos.criar({ nome: 'Aluguel', valor: 150000, diaVencimento: 5, categoriaId })
    const notebook = r.parcelados.criar({ descricao: 'Notebook', valorTotal: 100000, numParcelas: 10, dataPrimeiraParcela: '2026-05-05' })

    const { resumo, fluxo, projecao } = await criarHandlersDashboard(r)['dashboard:obter']({ competencia: '2026-10' })
    expect(resumo).toMatchObject({ liquido: 497339, gastosFixos: 150000, parcelas: 10000, sobra: 337339 })
    expect(fluxo.nos.map(({ id }) => id)).toEqual([
      'bruto',
      'impostos',
      'liquido',
      'gastosFixos',
      'parcelas',
      'sobra',
      `gastosFixos:${aluguel.id}`,
      `parcelas:${notebook.id}`,
    ])
    expect(fluxo.nos.slice(-2).map(({ rotulo }) => rotulo)).toEqual(['Aluguel', 'Notebook'])
    expect(projecao).toHaveLength(12)
    expect(projecao[0]).toEqual(resumo)
    expect(projecao.at(-1)?.competencia).toBe('2027-09')
  })

  it('banco vazio: aviso sem renda e fluxo vazio', async () => {
    const { resumo, fluxo } = await criarHandlersDashboard(repositorios())['dashboard:obter']({ competencia: '2026-10' })
    expect(resumo).toMatchObject({ aviso: { tipo: 'sem-renda' }, liquido: 0, comprometido: 0, sobra: 0 })
    expect(fluxo).toEqual({ nos: [], ligacoes: [] })
  })

  it('simula a compra sobre os dados do banco sem gravar nada (T-23)', async () => {
    const r = repositorios()
    r.renda.salvar({ vigenteDesde: '2026-01-01', salarioBruto: 600000 })
    r.parcelados.criar({ descricao: 'Notebook', valorTotal: 100000, numParcelas: 10, dataPrimeiraParcela: '2026-05-05' })
    const compra = { valorTotal: 600000, numParcelas: 1, dataPrimeiraParcela: '2026-11-10' }

    const simulacao = await criarHandlersDashboard(r)['dashboard:simular']({ competencia: '2026-10', compra, precoAVista: null })
    expect(simulacao.antes).toEqual((await criarHandlersDashboard(r)['dashboard:obter']({ competencia: '2026-10' })).projecao)
    expect(simulacao.depois[1]).toMatchObject({ competencia: '2026-11', parcelas: 610000, sobra: 497339 - 610000 })
    expect(simulacao).toMatchObject({ primeiroNegativoAntes: null, primeiroNegativoDepois: '2026-11' })
    expect(r.parcelados.listar()).toHaveLength(1)
  })

  it('o canal recusa compra com parcela abaixo de R$ 0,01 ou valor fracionado', () => {
    const entrada = canais['dashboard:simular'].entrada
    const compra = { valorTotal: 1000, numParcelas: 1, dataPrimeiraParcela: '2026-10-19' }
    expect(entrada.safeParse({ competencia: '2026-10', compra }).success).toBe(true)
    expect(entrada.safeParse({ competencia: '2026-10', compra: { ...compra, valorTotal: 2, numParcelas: 3 } }).success).toBe(false)
    expect(entrada.safeParse({ competencia: '2026-10', compra: { ...compra, valorTotal: 10.5 } }).success).toBe(false)
  })
})

describe('finanças: CDI e limite de comprometimento (T-24)', () => {
  it('padrão sem CDI, 100% do CDI e sem limite; grava e lê as três', async () => {
    const handlers = criarHandlersDashboard(repositorios())
    expect(await handlers['config:obterFinancas']({})).toEqual({ cdiAnual: null, percentualDoCdi: 10000, limiteParcelas: null })
    const novas = { cdiAnual: 1490, percentualDoCdi: 11000, limiteParcelas: 3000 }
    expect(await handlers['config:definirFinancas'](novas)).toEqual(novas)
    expect(await criarHandlersDashboard(repositorios())['config:obterFinancas']({})).toEqual(novas)
  })

  it('o canal recusa limite zero ou acima de 100% e percentual fracionado', () => {
    const entrada = canais['config:definirFinancas'].entrada
    const validas = { cdiAnual: 1490, percentualDoCdi: 10000, limiteParcelas: 3000 }
    expect(entrada.safeParse(validas).success).toBe(true)
    expect(entrada.safeParse({ ...validas, limiteParcelas: 0 }).success).toBe(false)
    expect(entrada.safeParse({ ...validas, limiteParcelas: 10001 }).success).toBe(false)
    expect(entrada.safeParse({ ...validas, cdiAnual: 14.9 }).success).toBe(false)
  })

  it('dashboard alerta acima do limite e a simulação usa CDI e limite gravados', async () => {
    const r = repositorios()
    r.renda.salvar({ vigenteDesde: '2026-01-01', salarioBruto: 600000 })
    r.parcelados.criar({ descricao: 'Notebook', valorTotal: 100000, numParcelas: 10, dataPrimeiraParcela: '2026-05-05' })
    const handlers = criarHandlersDashboard(r)

    // Parcelas de R$ 100,00 sobre líquido de R$ 4.973,39 = 2,0107% (mostrado como 2,02%, para cima).
    await handlers['config:definirFinancas']({ cdiAnual: 1200, percentualDoCdi: 10000, limiteParcelas: 200 })
    expect((await handlers['dashboard:obter']({ competencia: '2026-10' })).alertaLimite).toEqual({ limite: 200, percentual: 202 })
    await handlers['config:definirFinancas']({ cdiAnual: 1200, percentualDoCdi: 10000, limiteParcelas: 300 })
    expect((await handlers['dashboard:obter']({ competencia: '2026-10' })).alertaLimite).toBeNull()

    const compra = { valorTotal: 300000, numParcelas: 3, dataPrimeiraParcela: '2026-11-10' }
    const simulacao = await handlers['dashboard:simular']({ competencia: '2026-10', compra, precoAVista: 290000 })
    expect(simulacao).toMatchObject({ limiteParcelas: 300, primeiroAcimaDoLimiteDepois: '2026-11' })
    expect(simulacao.comparacao).toMatchObject({ tipo: 'ok', valorPresente: 297189, maisBarato: 'avista', diferenca: 7189 })
  })
})

describe('personalização dos gráficos (T-26)', () => {
  it('padrão vazio; grava cores e posições e lê de novo', async () => {
    const handlers = criarHandlersDashboard(repositorios())
    expect(await handlers['dashboard:obterPersonalizacao']({})).toEqual({ coresSankey: {}, posicoesSankey: {}, coresProjecao: {} })
    const nova = {
      coresSankey: { gastosFixos: '#ff8800' },
      posicoesSankey: { sobra: { dx: 0.1, dy: -0.25 } },
      coresProjecao: { positiva: '#00aa66' },
    }
    expect(await handlers['dashboard:definirPersonalizacao'](nova)).toEqual(nova)
    expect(await criarHandlersDashboard(repositorios())['dashboard:obterPersonalizacao']({})).toEqual(nova)
  })

  it('o canal recusa nó desconhecido, cor fora de #rrggbb e deslocamento fora da área', () => {
    const entrada = canais['dashboard:definirPersonalizacao'].entrada
    const vazia = { coresSankey: {}, posicoesSankey: {}, coresProjecao: {} }
    expect(entrada.safeParse({ ...vazia, coresSankey: { sobra: '#ABCDEF' } }).success).toBe(true)
    expect(entrada.safeParse({ ...vazia, coresSankey: { outro: '#abcdef' } }).success).toBe(false)
    // Ramos do Sankey (D47): gasto ou parcelado pelo id, ou "outros".
    for (const id of ['gastosFixos:3', 'parcelas:outros'])
      expect(entrada.safeParse({ ...vazia, coresSankey: { [id]: '#abcdef' }, posicoesSankey: { [id]: { dx: 0, dy: 0 } } }).success, id).toBe(true)
    for (const id of ['gastosFixos:0', 'gastosFixos:01', 'parcelas:-1', 'parcelas:1.5', 'sobra:1', 'gastosFixos:', 'gastosFixos:1234567890123456'])
      expect(entrada.safeParse({ ...vazia, coresSankey: { [id]: '#abcdef' } }).success, id).toBe(false)
    expect(entrada.safeParse({ ...vazia, coresProjecao: { positiva: 'verde' } }).success).toBe(false)
    expect(entrada.safeParse({ ...vazia, posicoesSankey: { sobra: { dx: 1.5, dy: 0 } } }).success).toBe(false)
  })
})
