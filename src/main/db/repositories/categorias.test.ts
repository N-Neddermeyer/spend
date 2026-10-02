import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ErroParaUsuario } from '../../erros'
import { abrirBanco, type Banco } from '../connection'
import { migrar } from '../migrate'
import { criarRepositorioCategorias, type RepositorioCategorias } from './categorias'
import { criarRepositorioGastosFixos } from './gastos-fixos'

let banco: Banco
let categorias: RepositorioCategorias
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
  categorias = criarRepositorioCategorias(banco)
})
afterEach(() => banco.close())

describe('repositório de categorias', () => {
  it('cria com cor nula por padrão e lista em ordem alfabética', () => {
    categorias.criar({ nome: 'Moradia' })
    categorias.criar({ nome: 'Assinaturas', cor: '#376166' })

    expect(categorias.listar().map(({ nome, cor }) => [nome, cor])).toEqual([
      ['Assinaturas', '#376166'],
      ['Moradia', null],
    ])
  })

  it('nome é único sem diferenciar maiúsculas, com mensagem para o usuário', () => {
    categorias.criar({ nome: 'Moradia' })
    expect(() => categorias.criar({ nome: 'moradia' })).toThrow(ErroParaUsuario)
    expect(() => categorias.criar({ nome: ' Moradia ' })).toThrow(/Já existe a categoria "Moradia"/)
  })

  it('unicidade também vale para letras acentuadas', () => {
    categorias.criar({ nome: 'Saúde' })
    expect(() => categorias.criar({ nome: 'SAÚDE' })).toThrow(/Já existe/)
  })

  it('lista em ordem alfabética pt-BR, com acento inicial junto da letra base', () => {
    for (const nome of ['Zoológico', 'Água', 'banco']) categorias.criar({ nome })
    expect(categorias.listar().map(({ nome }) => nome)).toEqual(['Água', 'banco', 'Zoológico'])
  })

  it('edita nome e cor; renomear para um nome existente é recusado', () => {
    const { id } = categorias.criar({ nome: 'Casa' })
    categorias.criar({ nome: 'Lazer' })
    expect(categorias.editar(id, { nome: 'Moradia', cor: '#17292B' })).toEqual({ id, nome: 'Moradia', cor: '#17292b' })
    expect(() => categorias.editar(id, { nome: 'LAZER' })).toThrow(/Já existe a categoria "LAZER"/)
    expect(() => categorias.editar(999, { nome: 'X' })).toThrow(/não encontrada/)
  })

  it('não exclui categoria em uso; exclui depois que ninguém usa', () => {
    const { id } = categorias.criar({ nome: 'Moradia' })
    const gastos = criarRepositorioGastosFixos(banco)
    const aluguel = gastos.criar({ nome: 'Aluguel', valor: 150000, diaVencimento: 5, categoriaId: id })

    expect(() => categorias.excluir(id)).toThrow(/em uso por 1 gasto/)
    gastos.excluir(aluguel.id)
    categorias.excluir(id)
    expect(categorias.listar()).toEqual([])
  })

  it('rejeita nome vazio e cor fora do formato', () => {
    expect(() => categorias.criar({ nome: '   ' })).toThrow()
    expect(() => categorias.criar({ nome: 'X', cor: 'azul' })).toThrow()
    expect(() => categorias.criar({ nome: 'X', cor: '#12345' })).toThrow()
  })
})
