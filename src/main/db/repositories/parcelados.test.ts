import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, type Banco } from '../connection'
import { migrar } from '../migrate'
import { criarRepositorioParcelados, type RepositorioParcelados } from './parcelados'

const geladeira = { descricao: 'Geladeira', valorTotal: 300000, numParcelas: 10, dataPrimeiraParcela: '2026-08-10' }

let banco: Banco
let parcelados: RepositorioParcelados
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
  parcelados = criarRepositorioParcelados(banco)
})
afterEach(() => banco.close())

describe('repositório de parcelados', () => {
  it('cria com origem e quitação nulas por padrão, e obtém pelo id', () => {
    const criado = parcelados.criar(geladeira)
    expect(criado).toEqual({ id: criado.id, ...geladeira, origemWishlistId: null, quitadoEm: null })
    expect(parcelados.obter(criado.id)).toEqual(criado)
    expect(() => parcelados.obter(999)).toThrow(/não encontrado/)
  })

  it('edita, inclusive registrando e desfazendo a quitação', () => {
    const criado = parcelados.criar(geladeira)
    expect(parcelados.editar(criado.id, { ...criado, quitadoEm: '2026-11' }).quitadoEm).toBe('2026-11')
    expect(parcelados.editar(criado.id, { ...criado, quitadoEm: null }).quitadoEm).toBeNull()
    expect(() => parcelados.editar(999, geladeira)).toThrow(/não encontrado/)
  })

  it('guarda a origem da wishlist', () => {
    expect(parcelados.criar({ ...geladeira, origemWishlistId: 7 }).origemWishlistId).toBe(7)
  })

  it('lista e exclui', () => {
    const { id } = parcelados.criar(geladeira)
    parcelados.criar({ ...geladeira, descricao: 'Celular' })
    parcelados.excluir(id)
    expect(parcelados.listar().map(({ descricao }) => descricao)).toEqual(['Celular'])
  })

  it.each([
    ['parcela abaixo de um centavo', { valorTotal: 5, numParcelas: 10 }],
    ['quitação antes da 1ª parcela', { quitadoEm: '2026-07' }],
    ['valor fracionário', { valorTotal: 1000.5 }],
  ])('rejeita %s', (_caso, invalido) => {
    expect(() => parcelados.criar({ ...geladeira, ...invalido })).toThrow()
  })

  it('o banco também recusa parcela abaixo de um centavo e formatos inválidos', () => {
    const inserir = banco.prepare(
      'INSERT INTO parcelados (descricao, valor_total, num_parcelas, data_primeira_parcela, quitado_em) VALUES (?, ?, ?, ?, ?)',
    )
    expect(() => inserir.run('X', 5, 10, '2026-08-10', null)).toThrow()
    expect(() => inserir.run('X', 1000, 2, '10/08/2026', null)).toThrow()
    expect(() => inserir.run('X', 1000, 2, '2026-08-10', '2026-8')).toThrow()
  })
})
