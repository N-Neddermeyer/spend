import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { criarSegredo, type Cofre } from '../cofre'
import { abrirBanco, type Banco } from '../db/connection'
import { migrar } from '../db/migrate'
import { criarRepositorioConfig } from '../db/repositories/config'
import { criarHandlersAgente } from './agente'

vi.mock('electron', () => ({ safeStorage: {} }))

const cofre: Cofre = { cifrar: (texto) => `cifrado:${texto}`, decifrar: (cifrado) => cifrado.replace(/^cifrado:/, '') }
const CHAVE = 'chave-ficticia-de-teste-0000'

let banco: Banco
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
})
afterEach(() => banco.close())

function criar(buscar: typeof fetch = vi.fn()) {
  const config = criarRepositorioConfig(banco)
  const chaveOllama = criarSegredo(config, cofre, 'chaveOllamaCifrada')
  return { handlers: criarHandlersAgente({ config, chaveOllama, buscar }), buscar }
}

describe('handlers do agente', () => {
  it('sem chave, informa sem chamar a rede', async () => {
    const { handlers, buscar } = criar()
    await expect(handlers['agente:status']({})).resolves.toEqual({
      modelo: 'gpt-oss:20b',
      chaveConfigurada: false,
      ok: false,
      motivo: 'Chave do Ollama Cloud não configurada.',
    })
    expect(buscar).not.toHaveBeenCalled()
  })

  it('com a chave salva, consulta a Ollama Cloud com ela', async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({ models: [{ name: 'gpt-oss:20b' }] })))
    const { handlers } = criar(buscar)
    handlers['config:definirChaveOllama']({ chave: CHAVE })

    await expect(handlers['agente:status']({})).resolves.toEqual({ modelo: 'gpt-oss:20b', chaveConfigurada: true, ok: true, motivo: null })
    const [url, opcoes] = buscar.mock.calls[0] ?? []
    expect(url).toBe('https://ollama.com/api/tags')
    expect(opcoes?.headers).toMatchObject({ Authorization: `Bearer ${CHAVE}` })
    const guardado = banco.prepare<[], { valor: string }>("SELECT valor FROM config WHERE chave = 'ollama_chave_cifrada'").get()
    expect(guardado?.valor).toBe(JSON.stringify(`cifrado:${CHAVE}`))
  })

  it('remover a chave volta ao estado sem chave', async () => {
    const { handlers } = criar()
    handlers['config:definirChaveOllama']({ chave: CHAVE })
    handlers['config:definirChaveOllama']({ chave: null })
    await expect(handlers['agente:status']({})).resolves.toMatchObject({ chaveConfigurada: false, ok: false })
  })
})
