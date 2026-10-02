import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { totalMensalGastosFixos } from '../../../core/gastos-fixos/gastos-fixos'
import { abrirBanco, type Banco } from '../connection'
import { migrar } from '../migrate'
import { criarRepositorioCategorias } from './categorias'
import { criarRepositorioGastosFixos, type RepositorioGastosFixos } from './gastos-fixos'

let banco: Banco
let gastos: RepositorioGastosFixos
let moradia: number
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
  moradia = criarRepositorioCategorias(banco).criar({ nome: 'Moradia' }).id
  gastos = criarRepositorioGastosFixos(banco)
})
afterEach(() => banco.close())

describe('repositório de gastos fixos', () => {
  it('cria ativo por padrão e lista ativos primeiro, por dia de vencimento', () => {
    gastos.criar({ nome: 'Internet', valor: 9990, diaVencimento: 15, categoriaId: moradia })
    gastos.criar({ nome: 'Aluguel', valor: 150000, diaVencimento: 5, categoriaId: moradia })
    gastos.criar({ nome: 'Academia', valor: 8990, diaVencimento: 1, categoriaId: moradia, ativo: false })

    const lista = gastos.listar()
    expect(lista.map(({ nome, ativo }) => [nome, ativo])).toEqual([
      ['Aluguel', true],
      ['Internet', true],
      ['Academia', false],
    ])
    expect(totalMensalGastosFixos(lista)).toBe(159990)
  })

  it('edita e inativa', () => {
    const aluguel = gastos.criar({ nome: 'Aluguel', valor: 150000, diaVencimento: 5, categoriaId: moradia })
    const editado = gastos.editar(aluguel.id, { ...aluguel, valor: 160000, ativo: false })

    expect(editado).toEqual({ ...aluguel, valor: 160000, ativo: false })
    expect(() => gastos.editar(999, aluguel)).toThrow(/não encontrado/)
  })

  it('exclui', () => {
    const { id } = gastos.criar({ nome: 'Aluguel', valor: 150000, diaVencimento: 5, categoriaId: moradia })
    gastos.excluir(id)
    expect(gastos.listar()).toEqual([])
  })

  it('recusa categoria inexistente com mensagem para o usuário', () => {
    expect(() => gastos.criar({ nome: 'Luz', valor: 20000, diaVencimento: 10, categoriaId: 999 })).toThrow(
      /Categoria inexistente/,
    )
  })

  it.each([
    ['valor fracionário', { valor: 99.9 }],
    ['valor zero', { valor: 0 }],
    ['dia 0', { diaVencimento: 0 }],
    ['dia 32', { diaVencimento: 32 }],
    ['nome vazio', { nome: ' ' }],
  ])('rejeita %s', (_caso, invalido) => {
    expect(() =>
      gastos.criar({ nome: 'Luz', valor: 20000, diaVencimento: 10, categoriaId: moradia, ...invalido }),
    ).toThrow()
  })
})
