import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, type Banco } from '../connection'
import { migrar, MIGRACOES } from '../migrate'
import { criarRepositorioWishlist, type RepositorioWishlist } from './wishlist'

const AGORA = new Date('2026-10-14T13:00:00.000Z')
const oferta = (loja: string, preco: number) => ({ titulo: `Geladeira Brastemp BRM54JB (${loja})`, loja, preco, url: null })
const cotacao = {
  consulta: 'Brastemp BRM54JB',
  fonte: 'google' as const,
  minimo: 309770,
  media: 351368,
  mediana: 340000,
  maximo: 404333,
  ofertas: [oferta('Amazon', 309770), oferta('belmicro', 340000), oferta('Casas Bahia', 404333)],
  modelo: 'gpt-oss:20b',
  baixaConfianca: false,
}

let banco: Banco
let wishlist: RepositorioWishlist
let relogio: Date
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
  relogio = AGORA
  wishlist = criarRepositorioWishlist(banco, () => relogio)
})
afterEach(() => banco.close())

describe('repositório da wishlist', () => {
  it('cria com padrões, data de hoje e obtém pelo id', () => {
    const criado = wishlist.criar({ item: 'Geladeira' })
    expect(criado).toEqual({
      id: criado.id,
      item: 'Geladeira',
      prioridade: 'media',
      prazoDesejado: null,
      status: 'desejado',
      especificacao: null,
      criadoEm: '2026-10-14',
    })
    expect(wishlist.obter(criado.id)).toEqual(criado)
    expect(() => wishlist.obter(999)).toThrow(/não encontrado/)
  })

  it('edita prioridade, prazo, status e especificação', () => {
    const { id } = wishlist.criar({ item: 'Geladeira' })
    const editado = wishlist.editar(id, {
      item: 'Geladeira 400L',
      prioridade: 'alta',
      prazoDesejado: '2026-12',
      status: 'desistiu',
      especificacao: { consulta: 'Brastemp BRM54JB' },
    })
    expect(editado).toMatchObject({ item: 'Geladeira 400L', prioridade: 'alta', prazoDesejado: '2026-12', status: 'desistiu' })
    expect(editado.especificacao).toEqual({ consulta: 'Brastemp BRM54JB' })
  })

  it('não aceita marcar como comprado pela edição (só pelo fluxo de compra)', () => {
    const { id } = wishlist.criar({ item: 'Geladeira' })
    expect(() => wishlist.editar(id, { item: 'Geladeira', status: 'comprado' as 'desejado' })).toThrow()
  })

  it('lista desejados primeiro, por prioridade e prazo, e filtra por status', () => {
    wishlist.criar({ item: 'Fone', prioridade: 'baixa' })
    wishlist.criar({ item: 'Notebook', prioridade: 'alta', prazoDesejado: '2027-03' })
    wishlist.criar({ item: 'Geladeira', prioridade: 'alta', prazoDesejado: '2026-12' })
    wishlist.criar({ item: 'Bicicleta', prioridade: 'alta', status: 'desistiu' })
    wishlist.criar({ item: 'Celular', prioridade: 'alta' })

    expect(wishlist.listar().map(({ item }) => item)).toEqual(['Geladeira', 'Notebook', 'Celular', 'Fone', 'Bicicleta'])
    expect(wishlist.listar('desistiu').map(({ item }) => item)).toEqual(['Bicicleta'])
    expect(wishlist.listar('comprado')).toEqual([])
  })

  it('define e limpa a especificação sem mexer no resto do item', () => {
    const criado = wishlist.criar({ item: 'Geladeira', prioridade: 'alta' })
    const definido = wishlist.definirEspecificacao(criado.id, { consulta: 'geladeira Brastemp 400 litros 220V' })
    expect(definido).toEqual({ ...criado, especificacao: { consulta: 'geladeira Brastemp 400 litros 220V' } })
    expect(wishlist.definirEspecificacao(criado.id, null).especificacao).toBeNull()
    expect(() => wishlist.definirEspecificacao(999, null)).toThrow(/não encontrado/)
  })

  it('JSON inválido gravado por fora é recusado na leitura', () => {
    const { id } = wishlist.criar({ item: 'Geladeira' })
    banco.prepare(`UPDATE wishlist SET especificacao = '{"outra":1}' WHERE id = ?`).run(id)
    expect(() => wishlist.obter(id)).toThrow()
  })
})

describe('cotações da wishlist', () => {
  it('registra com data e hora e devolve as ofertas validadas', () => {
    const { id } = wishlist.criar({ item: 'Geladeira' })
    const salva = wishlist.registrarCotacao(id, cotacao)
    expect(salva).toEqual({ id: salva.id, wishlistId: id, consultadoEm: '2026-10-14T13:00:00.000Z', ...cotacao })
    expect(() => wishlist.registrarCotacao(999, cotacao)).toThrow(/não encontrado/)
  })

  it('guarda o histórico e aponta a mais recente de cada item', () => {
    const geladeira = wishlist.criar({ item: 'Geladeira' })
    const fone = wishlist.criar({ item: 'Fone' })
    wishlist.registrarCotacao(geladeira.id, cotacao)
    relogio = new Date('2026-10-20T10:00:00.000Z')
    const nova = wishlist.registrarCotacao(geladeira.id, { ...cotacao, minimo: 299900, ofertas: [oferta('Magalu', 299900)], media: 299900, mediana: 299900, maximo: 299900, modelo: null, baixaConfianca: true })

    const ultimas = wishlist.ultimasCotacoes()
    expect(ultimas.get(geladeira.id)).toEqual(nova)
    expect(nova).toMatchObject({ modelo: null, baixaConfianca: true })
    expect(ultimas.has(fone.id)).toBe(false)
    expect(wishlist.cotacoesDoItem(geladeira.id).map(({ minimo }) => minimo)).toEqual([299900, 309770])
    // A anterior (T-25): só itens com duas ou mais cotações.
    const anteriores = wishlist.cotacoesAnteriores()
    expect(anteriores.get(geladeira.id)?.minimo).toBe(309770)
    expect(anteriores.has(fone.id)).toBe(false)
  })

  it('excluir o item apaga as cotações dele', () => {
    const { id } = wishlist.criar({ item: 'Geladeira' })
    wishlist.registrarCotacao(id, cotacao)
    wishlist.excluir(id)
    expect(wishlist.cotacoesDoItem(id)).toEqual([])
  })

  it('o banco recusa estatísticas incoerentes', () => {
    const { id } = wishlist.criar({ item: 'Geladeira' })
    expect(() => wishlist.registrarCotacao(id, { ...cotacao, maximo: 100 })).toThrow(/incoerentes/)
  })
})

describe('migração 008 (modelo e confiança)', () => {
  it('cotações antigas ficam sem modelo e com a confiança pelo número de ofertas', () => {
    const antigo = abrirBanco(':memory:')
    migrar(antigo, MIGRACOES.slice(0, 7))
    antigo.prepare(`INSERT INTO wishlist (item, criado_em) VALUES ('Geladeira', '2026-10-01')`).run()
    const inserir = antigo.prepare(
      `INSERT INTO cotacoes (wishlist_id, consulta, fonte, minimo, media, mediana, maximo, fontes, consultado_em)
       VALUES (1, 'geladeira', 'google', 100, 100, 100, 100, ?, '2026-10-01T10:00:00.000Z')`,
    )
    inserir.run(JSON.stringify([oferta('A', 100), oferta('B', 100)]))
    inserir.run(JSON.stringify([oferta('A', 100), oferta('B', 100), oferta('C', 100)]))
    migrar(antigo)
    const lidas = criarRepositorioWishlist(antigo).cotacoesDoItem(1)
    expect(lidas.map(({ modelo, baixaConfianca }) => ({ modelo, baixaConfianca }))).toEqual([
      { modelo: null, baixaConfianca: false },
      { modelo: null, baixaConfianca: true },
    ])
    antigo.close()
  })
})
