import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SemOfertas } from '../../agent/search/buscar-ofertas'
import { criarSegredo, type Cofre } from '../cofre'
import { criarCotador } from '../cotador'
import { abrirBanco, type Banco } from '../db/connection'
import { migrar } from '../db/migrate'
import { criarRepositorioConfig } from '../db/repositories/config'
import { ErroParaUsuario } from '../erros'
import { criarHandlersCotacao } from './cotacao'

vi.mock('electron', () => ({ safeStorage: {} }))

// Cofre de teste: "cifra" invertendo o texto, para provar que o banco não guarda o token puro.
const cofre: Cofre = {
  cifrar: (texto) => [...texto].reverse().join(''),
  decifrar: (cifrado) => [...cifrado].reverse().join(''),
}
const TOKEN = 'apify_api_tokenDeTesteComTamanhoOk123'
const ofertas = [
  { titulo: 'Geladeira Brastemp BRM54JB', loja: 'Amazon', preco: 309770, url: null },
  { titulo: 'Geladeira Brastemp BRM54JB', loja: 'Casas Bahia', preco: 404333, url: null },
  { titulo: 'Geladeira Brastemp BRM52MB', loja: 'Magalu', preco: 250000, url: null },
]

let banco: Banco
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
})
afterEach(() => banco.close())

function criar(buscar = vi.fn(async () => ({ fonte: 'google' as const, aviso: null, ofertas }))) {
  const tokenApify = criarSegredo(criarRepositorioConfig(banco), cofre, 'tokenApifyCifrado')
  // A cotação rápida (D34) não usa o assistente.
  const cliente = vi.fn(() => {
    throw new Error('a cotação rápida não deveria chamar o assistente')
  })
  return { handlers: criarHandlersCotacao({ tokenApify, cotar: criarCotador({ tokenApify, buscar, cliente }) }), buscar, tokenApify }
}

describe('handlers de cotação', () => {
  it('resume as ofertas que batem com o produto', async () => {
    const { handlers } = criar()
    const cotacao = await handlers['cotacao:pesquisar']({ produto: 'Brastemp BRM54JB' })
    expect(cotacao).toMatchObject({ produto: 'Brastemp BRM54JB', fonte: 'google', aviso: null, encontradas: 3, media: 357052, modelo: null })
    expect(cotacao.maisBarata).toMatchObject({ loja: 'Amazon', preco: 309770 })
  })

  it('passa o token decifrado para a busca e guarda só o cifrado', async () => {
    const { handlers, buscar } = criar()
    handlers['config:definirTokenApify']({ token: TOKEN })
    expect(handlers['config:obterApify']({})).toEqual({ tokenConfigurado: true })
    const guardado = banco.prepare<[], { valor: string }>("SELECT valor FROM config WHERE chave = 'apify_token_cifrado'").get()
    expect(guardado?.valor).not.toContain(TOKEN)

    await handlers['cotacao:pesquisar']({ produto: 'geladeira' })
    expect(buscar).toHaveBeenCalledWith('geladeira', TOKEN)

    handlers['config:definirTokenApify']({ token: null })
    expect(handlers['config:obterApify']({})).toEqual({ tokenConfigurado: false })
  })

  it('token que não decifra (banco de outra máquina) conta como ausente', () => {
    const { tokenApify } = criar()
    criarRepositorioConfig(banco).gravar('tokenApifyCifrado', 'lixo')
    const quebrado = criarSegredo(criarRepositorioConfig(banco), { ...cofre, decifrar: () => { throw new Error('DPAPI') } }, 'tokenApifyCifrado')
    expect(quebrado.ler()).toBeNull()
    expect(tokenApify.ler()).toBe('oxil')
  })

  it('falta de ofertas chega ao usuário com a explicação', async () => {
    const { handlers } = criar(vi.fn(async () => Promise.reject(new SemOfertas('Sem ofertas. Configure um token.'))))
    await expect(handlers['cotacao:pesquisar']({ produto: 'geladeira' })).rejects.toThrow(new ErroParaUsuario('Sem ofertas. Configure um token.'))
  })
})
