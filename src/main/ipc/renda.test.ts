import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, type Banco } from '../db/connection'
import { MIGRACOES, migrar } from '../db/migrate'
import { criarRepositorioConfig } from '../db/repositories/config'
import { criarRepositorioImpostos } from '../db/repositories/impostos'
import { criarRepositorioRenda } from '../db/repositories/renda'
import { criarHandlersRenda } from './renda'

let banco: Banco
const criar = () =>
  criarHandlersRenda({
    renda: criarRepositorioRenda(banco),
    impostos: criarRepositorioImpostos(banco),
    config: criarRepositorioConfig(banco),
  })

beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
})
afterEach(() => banco.close())

describe('handlers de renda', () => {
  it('detalha o salário recebido no mês (trabalhado no anterior): bruto → INSS → IRRF → líquido', async () => {
    const handlers = criar()
    await handlers['renda:salvar']({ vigenteDesde: '2026-01-01', salarioBruto: 600000 })

    expect(await handlers['renda:detalhe']({ competencia: '2026-10' })).toMatchObject({
      competencia: '2026-10',
      competenciaDoSalario: '2026-09',
      aviso: null,
      dependentes: 0,
      salario: { salarioBruto: 600000, inss: 64151, irrf: { irrf: 38510, reducao: 17975 }, liquido: 497339 },
    })
  })

  it('usa os dependentes configurados', async () => {
    const handlers = criar()
    await handlers['renda:salvar']({ vigenteDesde: '2026-01-01', salarioBruto: 600000 })
    await handlers['renda:definirDependentes']({ dependentes: 2 })

    expect(await handlers['renda:obter']({})).toMatchObject({ dependentes: 2 })
    expect(await handlers['renda:detalhe']({ competencia: '2026-10' })).toMatchObject({
      salario: { liquido: 600000 - 64151 - 28083 },
    })
  })

  it('reajuste de 15/07 vale para julho inteiro (D11) e é recebido em agosto (D30)', async () => {
    const handlers = criar()
    await handlers['renda:salvar']({ vigenteDesde: '2026-01-01', salarioBruto: 500000 })
    await handlers['renda:salvar']({ vigenteDesde: '2026-07-15', salarioBruto: 600000 })

    expect(await handlers['renda:detalhe']({ competencia: '2026-07' })).toMatchObject({ salario: { salarioBruto: 500000 } })
    expect(await handlers['renda:detalhe']({ competencia: '2026-08' })).toMatchObject({ salario: { salarioBruto: 600000 } })
  })

  it('avisa quando não há renda ou tabela vigente', async () => {
    const handlers = criar()
    expect(await handlers['renda:detalhe']({ competencia: '2026-10' })).toEqual({
      competencia: '2026-10',
      competenciaDoSalario: '2026-09',
      salario: null,
      aviso: { tipo: 'sem-renda' },
      dependentes: 0,
    })

    await handlers['renda:salvar']({ vigenteDesde: '2025-06-01', salarioBruto: 500000 })
    expect(await handlers['renda:detalhe']({ competencia: '2025-07' })).toMatchObject({
      salario: null,
      aviso: { tipo: 'sem-tabela', imposto: 'INSS' },
    })
  })

  it('sem nenhuma carga de imposto, aponta o IRRF quando só o INSS existe', async () => {
    banco.close()
    banco = abrirBanco(':memory:')
    migrar(banco, MIGRACOES.filter((migracao) => migracao.versao !== 3))
    criarRepositorioImpostos(banco).salvar({
      tipo: 'INSS',
      vigenteDesde: '2026-01-01',
      parametros: { faixas: [{ ate: 100000, aliquotaPontosBase: 750 }] },
    })
    const handlers = criar()
    await handlers['renda:salvar']({ vigenteDesde: '2026-01-01', salarioBruto: 500000 })

    expect(await handlers['renda:detalhe']({ competencia: '2026-10' })).toMatchObject({
      aviso: { tipo: 'sem-tabela', imposto: 'IRRF' },
    })
  })
})
