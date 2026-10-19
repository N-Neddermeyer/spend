import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Cotacao } from '../../shared/schemas/cotacao'
import { abrirBanco, type Banco } from '../db/connection'
import { migrar } from '../db/migrate'
import { criarRepositorioConfig } from '../db/repositories/config'
import { criarRepositorioGastosFixos } from '../db/repositories/gastos-fixos'
import { criarRepositorioImpostos } from '../db/repositories/impostos'
import { criarRepositorioParcelados, type RepositorioParcelados } from '../db/repositories/parcelados'
import { criarRepositorioRenda } from '../db/repositories/renda'
import { criarRepositorioWishlist, type RepositorioWishlist } from '../db/repositories/wishlist'
import { ErroParaUsuario } from '../erros'
import { criarHandlersDashboard } from './dashboard'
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
let parcelados: RepositorioParcelados
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
  wishlist = criarRepositorioWishlist(banco)
  parcelados = criarRepositorioParcelados(banco)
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
  const transacao = <T>(fazer: () => T): T => banco.transaction(fazer)()
  return { handlers: criarHandlersWishlist({ wishlist, parcelados, cotar, transacao }), cotar }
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

  it('comprar parcelado: item vira comprado e o parcelado nasce com a descrição e a origem do item', async () => {
    const { handlers } = criar()
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    const compra = await handlers['wishlist:comprar']({ id, valorTotal: 359000, numParcelas: 10, dataPrimeiraParcela: '2026-11-10' })
    expect(compra.item.status).toBe('comprado')
    expect(compra.parcelado).toMatchObject({ descricao: 'Geladeira', valorTotal: 359000, numParcelas: 10, origemWishlistId: id, quitadoEm: null })
    expect(parcelados.listar()).toEqual([compra.parcelado])
    // Sai da lista ativa (desejados) e entra no dashboard como parcela.
    expect(await handlers['wishlist:listar']({ status: 'desejado' })).toEqual([])
    const dashboard = criarHandlersDashboard({
      renda: criarRepositorioRenda(banco),
      impostos: criarRepositorioImpostos(banco),
      config: criarRepositorioConfig(banco),
      gastosFixos: criarRepositorioGastosFixos(banco),
      parcelados,
      transacao: <T>(fazer: () => T): T => banco.transaction(fazer)(),
    })
    const { resumo, projecao } = await dashboard['dashboard:obter']({ competencia: '2026-11' })
    expect(resumo.parcelas).toBe(35900)
    expect(projecao.map(({ parcelas }) => parcelas)).toEqual([...Array(10).fill(35900), 0, 0])
  })

  it('comprar à vista: parcelado de 1× na data da compra (D7)', async () => {
    const { handlers } = criar()
    const { id } = await handlers['wishlist:salvar'](novo('Bicicleta'))
    const { parcelado } = await handlers['wishlist:comprar']({ id, valorTotal: 120000, numParcelas: 1, dataPrimeiraParcela: '2026-10-19' })
    expect(parcelado).toMatchObject({ numParcelas: 1, valorTotal: 120000, dataPrimeiraParcela: '2026-10-19' })
  })

  it('status e parcelado na mesma transação: se o parcelado falha, o item continua desejado', async () => {
    const { handlers } = criar()
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    // Entrada que o IPC recusaria (parcela de menos de R$ 0,01): o parcelado falha depois de o status mudar.
    expect(() => handlers['wishlist:comprar']({ id, valorTotal: 5, numParcelas: 10, dataPrimeiraParcela: '2026-11-10' })).toThrow()
    expect(wishlist.obter(id).status).toBe('desejado')
    expect(parcelados.listar()).toEqual([])
  })

  it('só item desejado pode ser comprado, e uma vez só', async () => {
    const { handlers } = criar()
    const pagamento = { valorTotal: 100000, numParcelas: 1, dataPrimeiraParcela: '2026-10-19' }
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    await handlers['wishlist:comprar']({ id, ...pagamento })
    const naoDesejado = new ErroParaUsuario('Só itens desejados podem ser marcados como comprados.')
    expect(() => handlers['wishlist:comprar']({ id, ...pagamento })).toThrow(naoDesejado)
    const desistiu = await handlers['wishlist:salvar'](novo('Bicicleta', { status: 'desistiu' }))
    expect(() => handlers['wishlist:comprar']({ id: desistiu.id, ...pagamento })).toThrow(naoDesejado)
    expect(() => handlers['wishlist:comprar']({ id: 999, ...pagamento })).toThrow(/não encontrado/)
    expect(parcelados.listar()).toHaveLength(1)
  })

  it('exclui o item', async () => {
    const { handlers } = criar()
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    await handlers['wishlist:excluir']({ id })
    expect(await handlers['wishlist:listar']({ status: null })).toEqual([])
  })
})
