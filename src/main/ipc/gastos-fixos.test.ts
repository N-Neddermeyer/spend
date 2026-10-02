import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, type Banco } from '../db/connection'
import { migrar } from '../db/migrate'
import { criarRepositorioCategorias } from '../db/repositories/categorias'
import { criarRepositorioGastosFixos } from '../db/repositories/gastos-fixos'
import { criarHandlersGastosFixos } from './gastos-fixos'

let banco: Banco
let handlers: ReturnType<typeof criarHandlersGastosFixos>
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
  handlers = criarHandlersGastosFixos({
    gastosFixos: criarRepositorioGastosFixos(banco),
    categorias: criarRepositorioCategorias(banco),
  })
})
afterEach(() => banco.close())

describe('handlers de gastos fixos', () => {
  it('cria, edita pelo mesmo canal e lista com total só dos ativos', async () => {
    const moradia = await handlers['categorias:criar']({ nome: 'Moradia', cor: null })
    const aluguel = await handlers['gastosFixos:salvar']({
      nome: 'Aluguel',
      valor: 150000,
      diaVencimento: 5,
      categoriaId: moradia.id,
      ativo: true,
    })
    await handlers['gastosFixos:salvar']({ nome: 'Internet', valor: 9990, diaVencimento: 15, categoriaId: moradia.id, ativo: true })
    await handlers['gastosFixos:salvar']({ ...aluguel, valor: 160000 })
    await handlers['gastosFixos:salvar']({ nome: 'Academia', valor: 8990, diaVencimento: 1, categoriaId: moradia.id, ativo: false })

    const lista = await handlers['gastosFixos:listar']({})
    expect(lista.gastos).toHaveLength(3)
    expect(lista.categorias).toEqual([moradia])
    expect(lista.totalMensal).toBe(169990)
  })

  it('exclui', async () => {
    const { id: categoriaId } = await handlers['categorias:criar']({ nome: 'Moradia', cor: null })
    const { id } = await handlers['gastosFixos:salvar']({ nome: 'Luz', valor: 20000, diaVencimento: 10, categoriaId, ativo: true })
    await handlers['gastosFixos:excluir']({ id })
    expect((await handlers['gastosFixos:listar']({})).totalMensal).toBe(0)
  })
})
