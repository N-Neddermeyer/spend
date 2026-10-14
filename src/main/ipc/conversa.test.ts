import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarConversas } from '../../agent/conversas'
import type { Passo, Turno } from '../../agent/etapas/desambiguacao'
import { ErroOllama, type ClienteOllama } from '../../agent/ollama'
import { abrirBanco, type Banco } from '../db/connection'
import { migrar } from '../db/migrate'
import { criarRepositorioWishlist, type RepositorioWishlist } from '../db/repositories/wishlist'
import { ErroParaUsuario } from '../erros'
import { criarHandlersConversa } from './conversa'

const cliente = { modelo: 'gpt-oss:20b' } as unknown as ClienteOllama
const pergunta = (texto: string): Passo => ({ tipo: 'pergunta', texto })
const consulta = (texto: string): Passo => ({ tipo: 'consulta', texto })

let banco: Banco
let wishlist: RepositorioWishlist
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
  wishlist = criarRepositorioWishlist(banco)
})
afterEach(() => banco.close())

// `proximo` falso devolve os passos na ordem; o resto (conversas, IPC, banco) é o real.
function criar(...passos: (Passo | Error)[]) {
  const proximo = vi.fn<(cliente: ClienteOllama, conversa: Turno[]) => Promise<Passo>>(async () => {
    const passo = passos.shift()
    if (!passo) throw new Error('sem passo')
    if (passo instanceof Error) throw passo
    return passo
  })
  const conversas = criarConversas({ proximo, gerarId: (() => { let n = 0; return () => `conversa-${++n}` })() })
  return { handlers: criarHandlersConversa({ wishlist, conversas, cliente: () => cliente }), proximo }
}

describe('handlers da conversa com o assistente', () => {
  it('pergunta, recebe respostas e grava a busca final como especificação do item', async () => {
    const { handlers, proximo } = criar(pergunta('Qual a marca?'), pergunta('Qual a capacidade?'), consulta('geladeira Brastemp 400L'))
    const { id } = wishlist.criar({ item: 'geladeira' })

    const inicio = await handlers['agente:iniciar']({ wishlistId: id })
    expect(inicio).toEqual({ conversaId: 'conversa-1', passo: pergunta('Qual a marca?') })
    expect(proximo.mock.calls[0]?.[1]).toEqual([{ de: 'usuario', texto: 'geladeira' }])

    await handlers['agente:responder']({ conversaId: 'conversa-1', resposta: 'Brastemp' })
    const fim = await handlers['agente:responder']({ conversaId: 'conversa-1', resposta: '400 litros' })
    expect(fim).toEqual({ passo: consulta('geladeira Brastemp 400L') })
    expect(wishlist.obter(id).especificacao).toEqual({ consulta: 'geladeira Brastemp 400L' })

    await expect(handlers['agente:responder']({ conversaId: 'conversa-1', resposta: 'x' })).rejects.toThrow(ErroParaUsuario)
  })

  it('produto já específico encerra sem perguntas e grava na hora', async () => {
    const { handlers } = criar(consulta('Apple iPhone 15 128GB'))
    const { id } = wishlist.criar({ item: 'iPhone 15 128GB' })
    await expect(handlers['agente:iniciar']({ wishlistId: id })).resolves.toMatchObject({ passo: consulta('Apple iPhone 15 128GB') })
    expect(wishlist.obter(id).especificacao).toEqual({ consulta: 'Apple iPhone 15 128GB' })
  })

  it('busca final maior que o limite do campo é cortada', async () => {
    const { handlers } = criar(consulta(`geladeira ${'x'.repeat(200)}`))
    const { id } = wishlist.criar({ item: 'geladeira' })
    await handlers['agente:iniciar']({ wishlistId: id })
    expect(wishlist.obter(id).especificacao?.consulta).toHaveLength(120)
  })

  it('erro do Ollama chega ao usuário e a resposta pode ser enviada de novo', async () => {
    const { handlers } = criar(pergunta('Qual a marca?'), new ErroOllama('O Ollama não respondeu a tempo.'), consulta('geladeira Brastemp'))
    const { id } = wishlist.criar({ item: 'geladeira' })
    await handlers['agente:iniciar']({ wishlistId: id })

    await expect(handlers['agente:responder']({ conversaId: 'conversa-1', resposta: 'Brastemp' })).rejects.toThrow(
      new ErroParaUsuario('O Ollama não respondeu a tempo.'),
    )
    await expect(handlers['agente:responder']({ conversaId: 'conversa-1', resposta: 'Brastemp' })).resolves.toEqual({
      passo: consulta('geladeira Brastemp'),
    })
  })

  it('não grava a busca se o item deixou de ser desejado durante a conversa', async () => {
    const { handlers } = criar(pergunta('Qual a marca?'), consulta('geladeira Brastemp'))
    const { id } = wishlist.criar({ item: 'geladeira' })
    await handlers['agente:iniciar']({ wishlistId: id })
    wishlist.editar(id, { item: 'geladeira', status: 'desistiu' })
    await expect(handlers['agente:responder']({ conversaId: 'conversa-1', resposta: 'Brastemp' })).rejects.toThrow(
      new ErroParaUsuario('O item mudou de situação durante a conversa; a busca não foi gravada.'),
    )
    expect(wishlist.obter(id).especificacao).toBeNull()
  })

  it('conversa desconhecida e item que não é desejado são recusados', async () => {
    const { handlers, proximo } = criar()
    await expect(handlers['agente:responder']({ conversaId: 'nao-existe', resposta: 'x' })).rejects.toThrow(
      new ErroParaUsuario('Esta conversa já terminou ou expirou. Comece de novo.'),
    )
    const { id } = wishlist.criar({ item: 'Bicicleta', status: 'desistiu' })
    await expect(handlers['agente:iniciar']({ wishlistId: id })).rejects.toThrow(new ErroParaUsuario('Só itens desejados podem ser refinados.'))
    expect(proximo).not.toHaveBeenCalled()
  })
})
