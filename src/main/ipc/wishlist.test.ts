import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Cotacao } from '../../shared/schemas/cotacao'
import { abrirBanco, type Banco } from '../db/connection'
import { migrar } from '../db/migrate'
import { criarRepositorioWishlist, type RepositorioWishlist } from '../db/repositories/wishlist'
import { ErroParaUsuario } from '../erros'
import { criarHandlersWishlist } from './wishlist'

const oferta = (loja: string, preco: number) => ({ titulo: `Geladeira Brastemp BRM54JB ${loja}`, loja, preco, url: null })
const cotacaoComOfertas = (produto: string): Cotacao => ({
  produto,
  fonte: 'google',
  aviso: null,
  encontradas: 52,
  ofertas: [oferta('Amazon', 313730), oferta('Casas Bahia', 404333)],
  media: 359032,
  mediana: 359032,
  maximo: 404333,
  maisBarata: oferta('Amazon', 313730),
  foraDaCurva: [],
  baixaConfianca: true,
  modelo: 'gpt-oss:20b',
})
const semOfertas = (produto: string): Cotacao => ({
  produto,
  fonte: 'google',
  aviso: null,
  encontradas: 30,
  ofertas: [],
  media: null,
  mediana: null,
  maximo: null,
  maisBarata: null,
  foraDaCurva: [],
  baixaConfianca: true,
  modelo: 'gpt-oss:20b',
})

let banco: Banco
let wishlist: RepositorioWishlist
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
  wishlist = criarRepositorioWishlist(banco)
})
afterEach(() => banco.close())

// Handlers recebem a entrada já validada pelo zod (padrões preenchidos).
const novo = (item: string, extra: Partial<{ id: number; prioridade: 'alta' | 'media' | 'baixa'; prazoDesejado: string; status: 'desejado' | 'desistiu' }> = {}) => ({
  item,
  prioridade: 'media' as const,
  prazoDesejado: null,
  status: 'desejado' as const,
  ...extra,
})

function criar(cotar = vi.fn(async (produto: string) => cotacaoComOfertas(produto))) {
  return { handlers: criarHandlersWishlist({ wishlist, cotar }), cotar }
}

describe('handlers da wishlist', () => {
  it('cria, lista com a última cotação e filtra por status', async () => {
    const { handlers } = criar()
    const geladeira = await handlers['wishlist:salvar'](novo('Geladeira', { prioridade: 'alta' }))
    await handlers['wishlist:salvar'](novo('Bicicleta', { status: 'desistiu' }))
    await handlers['wishlist:cotar']({ id: geladeira.id })

    const todos = await handlers['wishlist:listar']({ status: null })
    expect(todos.map(({ item }) => item.item)).toEqual(['Geladeira', 'Bicicleta'])
    expect(todos[0]?.ultimaCotacao).toMatchObject({ minimo: 313730, media: 359032, maximo: 404333 })
    expect(todos[1]?.ultimaCotacao).toBeNull()
    expect((await handlers['wishlist:listar']({ status: 'desistiu' })).map(({ item }) => item.item)).toEqual(['Bicicleta'])
  })

  it('cota pela especificação quando existe, senão pelo nome do item, e salva no histórico', async () => {
    const { handlers, cotar } = criar()
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    const { cotacao, salva } = await handlers['wishlist:cotar']({ id })
    expect(cotar).toHaveBeenCalledWith('Geladeira', expect.objectContaining({ conferir: true }))
    expect(cotacao.media).toBe(359032)
    expect(salva).toMatchObject({ wishlistId: id, consulta: 'Geladeira', fonte: 'google', minimo: 313730 })

    wishlist.editar(id, { item: 'Geladeira', especificacao: { consulta: 'Brastemp BRM54JB' } })
    await handlers['wishlist:cotar']({ id })
    expect(cotar).toHaveBeenLastCalledWith('Brastemp BRM54JB', expect.objectContaining({ conferir: true }))
    expect(wishlist.cotacoesDoItem(id)).toHaveLength(2)
  })

  it('cotação sem oferta compatível não entra no histórico', async () => {
    const { handlers } = criar(vi.fn(async (produto: string) => semOfertas(produto)))
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    const { cotacao, salva } = await handlers['wishlist:cotar']({ id })
    expect(cotacao.encontradas).toBe(30)
    expect(salva).toBeNull()
    expect(wishlist.cotacoesDoItem(id)).toEqual([])
  })

  it('editar mantém a especificação gravada pelo agente', async () => {
    const { handlers } = criar()
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    wishlist.editar(id, { item: 'Geladeira', especificacao: { consulta: 'Brastemp BRM54JB' } })
    const editado = await handlers['wishlist:salvar'](novo('Geladeira 400L', { id, prioridade: 'baixa', prazoDesejado: '2027-01' }))
    expect(editado).toMatchObject({ item: 'Geladeira 400L', prioridade: 'baixa', especificacao: { consulta: 'Brastemp BRM54JB' } })
  })

  it('item comprado não pode ser editado por aqui', async () => {
    const { handlers } = criar()
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    banco.prepare(`UPDATE wishlist SET status = 'comprado' WHERE id = ?`).run(id)
    await expect(Promise.resolve().then(() => handlers['wishlist:salvar'](novo('Outro', { id })))).rejects.toThrow(
      new ErroParaUsuario('Item já comprado não pode ser editado.'),
    )
  })

  it('não cota item que deixou de ser desejado', async () => {
    const { handlers, cotar } = criar()
    const { id } = await handlers['wishlist:salvar'](novo('Bicicleta', { status: 'desistiu' }))
    await expect(handlers['wishlist:cotar']({ id })).rejects.toThrow(new ErroParaUsuario('Só itens desejados podem ser cotados.'))
    expect(cotar).not.toHaveBeenCalled()
  })

  it('repassa o progresso da cotação para a janela que pediu', async () => {
    const cotar = vi.fn(async (produto: string, opcoes?: { aoAvancar?: (etapa: 'buscando' | 'conferindo') => void }) => {
      opcoes?.aoAvancar?.('buscando')
      opcoes?.aoAvancar?.('conferindo')
      return cotacaoComOfertas(produto)
    })
    const { handlers } = criar(cotar)
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    const avisarProgresso = vi.fn()
    await handlers['wishlist:cotar']({ id }, { avisarProgresso })
    expect(avisarProgresso.mock.calls).toEqual([['buscando'], ['conferindo'], ['salvando']])
  })

  it('item que deixou de ser desejado durante a cotação não ganha histórico', async () => {
    const { handlers } = criar(
      vi.fn(async (produto: string) => {
        banco.prepare(`UPDATE wishlist SET status = 'desistiu'`).run()
        return cotacaoComOfertas(produto)
      }),
    )
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    await expect(handlers['wishlist:cotar']({ id })).rejects.toThrow(
      new ErroParaUsuario('O item mudou de situação durante a cotação; ela não foi gravada.'),
    )
    expect(wishlist.cotacoesDoItem(id)).toEqual([])
  })

  it('histórico do item: da cotação mais recente para a mais antiga', async () => {
    let agora = new Date('2026-10-10T10:00:00.000Z')
    wishlist = criarRepositorioWishlist(banco, () => agora)
    const { handlers } = criar()
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    await handlers['wishlist:cotar']({ id })
    agora = new Date('2026-10-16T09:00:00.000Z')
    await handlers['wishlist:cotar']({ id })
    const historico = await handlers['wishlist:historico']({ id })
    expect(historico.map(({ consultadoEm }) => consultadoEm)).toEqual(['2026-10-16T09:00:00.000Z', '2026-10-10T10:00:00.000Z'])
    expect(() => handlers['wishlist:historico']({ id: 999 })).toThrow(/não encontrado/)
  })

  it('exclui o item', async () => {
    const { handlers } = criar()
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    await handlers['wishlist:excluir']({ id })
    expect(await handlers['wishlist:listar']({ status: null })).toEqual([])
  })
})
