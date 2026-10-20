import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StatusOllama } from '../../agent/ollama'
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
import { canais } from '../../shared/ipc'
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
// Mesmo relógio para a data das cotações e para os avisos de defasagem (T-25).
let relogio: Date
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
  relogio = new Date('2026-10-01T12:00:00.000Z')
  wishlist = criarRepositorioWishlist(banco, () => relogio)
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

const OLLAMA_OK = async (): Promise<StatusOllama> => ({ ok: true })

function criar(cotar = vi.fn(async (produto: string) => cotacaoComOfertas(produto)), verificarOllama = OLLAMA_OK) {
  const transacao = <T>(fazer: () => T): T => banco.transaction(fazer)()
  const config = criarRepositorioConfig(banco)
  const handlers = criarHandlersWishlist({ wishlist, parcelados, config, cotar, verificarOllama, transacao, agora: () => relogio })
  return { handlers, cotar }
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

describe('re-cotação e alerta de queda (T-25)', () => {
  // Cotação com uma oferta só: mínimo, média, mediana e máximo iguais ao preço.
  const comPreco = (preco: number) => (produto: string): Cotacao => ({
    ...cotacaoComOfertas(produto),
    ofertas: [oferta('Amazon', preco)],
    media: preco,
    mediana: preco,
    maximo: preco,
    maisBarata: oferta('Amazon', preco),
  })
  const DIA = 86_400_000
  const passarDias = (dias: number) => {
    relogio = new Date(relogio.getTime() + dias * DIA)
  }

  it('padrões de 20 dias e 10%; grava e lê', async () => {
    const { handlers } = criar()
    expect(await handlers['config:obterAvisosDeCotacao']({})).toEqual({ diasParaRecotar: 20, quedaMinima: 1000 })
    expect(await handlers['config:definirAvisosDeCotacao']({ diasParaRecotar: 7, quedaMinima: 500 })).toEqual({ diasParaRecotar: 7, quedaMinima: 500 })
    expect(await criar().handlers['config:obterAvisosDeCotacao']({})).toEqual({ diasParaRecotar: 7, quedaMinima: 500 })
  })

  it('o canal recusa dias fora de 1 a 365 e queda zero, acima de 100% ou fracionada', () => {
    const entrada = canais['config:definirAvisosDeCotacao'].entrada
    const validos = { diasParaRecotar: 20, quedaMinima: 1000 }
    expect(entrada.safeParse(validos).success).toBe(true)
    expect(entrada.safeParse({ ...validos, diasParaRecotar: 0 }).success).toBe(false)
    expect(entrada.safeParse({ ...validos, diasParaRecotar: 366 }).success).toBe(false)
    expect(entrada.safeParse({ ...validos, quedaMinima: 0 }).success).toBe(false)
    expect(entrada.safeParse({ ...validos, quedaMinima: 10001 }).success).toBe(false)
    expect(entrada.safeParse({ ...validos, quedaMinima: 10.5 }).success).toBe(false)
  })

  it('lista marca defasada a partir de N dias e só para desejados', async () => {
    const { handlers } = criar()
    const geladeira = await handlers['wishlist:salvar'](novo('Geladeira'))
    const fone = await handlers['wishlist:salvar'](novo('Fone'))
    await handlers['wishlist:cotar']({ id: geladeira.id })
    await handlers['wishlist:cotar']({ id: fone.id })
    await handlers['wishlist:salvar'](novo('Fone', { id: fone.id, status: 'desistiu' }))

    passarDias(19)
    expect((await handlers['wishlist:listar']({ status: null })).map(({ defasada }) => defasada)).toEqual([false, false])
    passarDias(1)
    const lista = await handlers['wishlist:listar']({ status: null })
    expect(lista.map(({ item, defasada }) => [item.item, defasada])).toEqual([['Geladeira', true], ['Fone', false]])
  })

  it('queda da mediana acima de 10% contra a cotação anterior; no limiar exato, não', async () => {
    const precos = [100000, 90000, 80999]
    const cotar = vi.fn(async (produto: string) => comPreco(precos.shift() ?? 0)(produto))
    const { handlers } = criar(cotar)
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    const queda = async () => (await handlers['wishlist:listar']({ status: null }))[0]?.queda

    await handlers['wishlist:cotar']({ id })
    expect(await queda()).toBeNull()
    passarDias(1)
    await handlers['wishlist:cotar']({ id })
    expect(await queda()).toBeNull()
    passarDias(1)
    await handlers['wishlist:cotar']({ id })
    // R$ 900,00 → R$ 809,99: 10,0011% → 10,01%.
    expect(await queda()).toEqual({ anterior: 90000, atual: 80999, percentual: 1001 })
  })

  it('item refinado entre as cotações (busca diferente): sem alerta de queda', async () => {
    const precos = [100000, 50000]
    const cotar = vi.fn(async (produto: string) => comPreco(precos.shift() ?? 0)(produto))
    const { handlers } = criar(cotar)
    const { id } = await handlers['wishlist:salvar'](novo('Celular'))
    await handlers['wishlist:cotar']({ id })
    wishlist.definirEspecificacao(id, { consulta: 'celular samsung a15' })
    passarDias(1)
    await handlers['wishlist:cotar']({ id })
    expect((await handlers['wishlist:listar']({ status: null }))[0]?.queda).toBeNull()
  })

  it('não roda com o Ollama desligado: nada é buscado nem gravado', async () => {
    const desligado = async (): Promise<StatusOllama> => ({ ok: false, motivo: 'Chave do Ollama Cloud não configurada.' })
    const { handlers, cotar } = criar(undefined, desligado)
    const { id } = await handlers['wishlist:salvar'](novo('Geladeira'))
    await handlers['wishlist:cotar']({ id })
    passarDias(20)
    expect(await handlers['wishlist:recotar']({})).toEqual({ tipo: 'sem-ollama', motivo: 'Chave do Ollama Cloud não configurada.' })
    expect(cotar).toHaveBeenCalledTimes(1)
    expect(wishlist.cotacoesDoItem(id)).toHaveLength(1)
  })

  it('re-cota só os desejados defasados, com a especificação salva, e aponta a queda', async () => {
    const precos = [100000, 50000, 85000]
    const cotar = vi.fn(async (produto: string) => comPreco(precos.shift() ?? 0)(produto))
    const verificar = vi.fn(OLLAMA_OK)
    const { handlers } = criar(cotar, verificar)
    const geladeira = await handlers['wishlist:salvar'](novo('Geladeira'))
    wishlist.definirEspecificacao(geladeira.id, { consulta: 'geladeira brastemp brm54jb' })
    const fone = await handlers['wishlist:salvar'](novo('Fone'))
    await handlers['wishlist:salvar'](novo('Mesa'))
    await handlers['wishlist:cotar']({ id: geladeira.id })
    passarDias(10)
    await handlers['wishlist:cotar']({ id: fone.id })
    passarDias(10)

    // Só a geladeira tem 20 dias; o fone tem 10 e a mesa nunca foi cotada.
    const resultado = await handlers['wishlist:recotar']({})
    expect(resultado).toMatchObject({
      tipo: 'ok',
      itens: [{ id: geladeira.id, item: 'Geladeira', erro: null, queda: { anterior: 100000, atual: 85000, percentual: 1500 } }],
    })
    expect(cotar).toHaveBeenLastCalledWith('geladeira brastemp brm54jb', expect.objectContaining({ conferir: true }))
    expect(verificar).toHaveBeenCalledTimes(1)
    expect(wishlist.cotacoesDoItem(geladeira.id)).toHaveLength(2)
    const lista = await handlers['wishlist:listar']({ status: 'desejado' })
    expect(lista.find(({ item }) => item.id === geladeira.id)).toMatchObject({ defasada: false, queda: { percentual: 1500 } })
  })

  it('erro de um item não para os outros; nada defasado nem consulta o Ollama', async () => {
    const verificar = vi.fn(OLLAMA_OK)
    const cotar = vi.fn(async (produto: string) => cotacaoComOfertas(produto))
    const { handlers } = criar(cotar, verificar)
    expect(await handlers['wishlist:recotar']({})).toEqual({ tipo: 'ok', itens: [] })
    expect(verificar).not.toHaveBeenCalled()

    const geladeira = await handlers['wishlist:salvar'](novo('Geladeira'))
    const fone = await handlers['wishlist:salvar'](novo('Fone'))
    await handlers['wishlist:cotar']({ id: geladeira.id })
    await handlers['wishlist:cotar']({ id: fone.id })
    passarDias(30)
    cotar.mockRejectedValueOnce(new ErroParaUsuario('O Google Shopping não trouxe ofertas.'))
    const resultado = await handlers['wishlist:recotar']({})
    expect(resultado).toMatchObject({
      tipo: 'ok',
      itens: [
        { item: 'Fone', salva: null, erro: 'O Google Shopping não trouxe ofertas.' },
        { item: 'Geladeira', erro: null, queda: null },
      ],
    })
  })
})
