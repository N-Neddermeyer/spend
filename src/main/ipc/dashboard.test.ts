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
})

describe('handler do dashboard', () => {
  it('junta renda, impostos oficiais, gastos fixos e parcelados do banco', async () => {
    const r = repositorios()
    r.renda.salvar({ vigenteDesde: '2026-01-01', salarioBruto: 600000 })
    const { id: categoriaId } = criarRepositorioCategorias(banco).criar({ nome: 'Moradia' })
    r.gastosFixos.criar({ nome: 'Aluguel', valor: 150000, diaVencimento: 5, categoriaId })
    r.parcelados.criar({ descricao: 'Notebook', valorTotal: 100000, numParcelas: 10, dataPrimeiraParcela: '2026-05-05' })

    const { resumo, fluxo, projecao } = await criarHandlersDashboard(r)['dashboard:obter']({ competencia: '2026-10' })
    expect(resumo).toMatchObject({ liquido: 497339, gastosFixos: 150000, parcelas: 10000, sobra: 337339 })
    expect(fluxo.nos.map(({ id }) => id)).toEqual(['bruto', 'impostos', 'liquido', 'gastosFixos', 'parcelas', 'sobra'])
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

    const simulacao = await criarHandlersDashboard(r)['dashboard:simular']({ competencia: '2026-10', compra })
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
