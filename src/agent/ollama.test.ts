import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { criarClienteOllama, ErroOllama } from './ollama'

const CONFIG = { url: 'https://ollama.com', chave: 'chave-de-teste', modelo: 'gpt-oss:20b' }
const respostaSchema = z.object({ s: z.enum(['q', 'ok']), t: z.string().optional(), q: z.string().optional() })
const MENSAGENS = [{ role: 'user' as const, content: 'geladeira' }]

const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status })
const comTexto = (content: string) => json({ message: { role: 'assistant', content } })

describe('conversarJson', () => {
  it('envia modelo, chave e o schema como format, e devolve o JSON validado', async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(comTexto('{"s":"q","t":"Qual a marca?"}'))
    const resposta = await criarClienteOllama(CONFIG, buscar).conversarJson(MENSAGENS, respostaSchema)

    expect(resposta).toEqual({ s: 'q', t: 'Qual a marca?' })
    const [url, opcoes] = buscar.mock.calls[0] ?? []
    expect(url).toBe('https://ollama.com/api/chat')
    expect(opcoes?.headers).toMatchObject({ Authorization: 'Bearer chave-de-teste' })
    const corpo = JSON.parse(String(opcoes?.body))
    expect(corpo).toMatchObject({ model: 'gpt-oss:20b', stream: false, messages: MENSAGENS })
    expect(corpo.format).toMatchObject({ type: 'object', required: ['s'] })
  })

  it('aceita a resposta que o gpt-oss manda como chamada de ferramenta (resposta real gravada)', async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(
      json({
        message: {
          role: 'assistant',
          content: '',
          thinking: 'We need to ask up to 3 questions. First question: brand.',
          tool_calls: [{ id: 'call_kh7jgr9t', function: { index: 0, name: 'assistant', arguments: { s: 'q', t: 'Qual a marca?' } } }],
        },
        done_reason: 'stop',
      }),
    )
    await expect(criarClienteOllama(CONFIG, buscar).conversarJson(MENSAGENS, respostaSchema)).resolves.toEqual({ s: 'q', t: 'Qual a marca?' })
  })

  it('JSON inválido gera 1 nova tentativa', async () => {
    const buscar = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(comTexto('{"s":"q","t":"A?"}{"s":"q","t":"B?"}'))
      .mockResolvedValueOnce(comTexto('{"s":"ok","q":"geladeira Brastemp 400L 220V"}'))
    const resposta = await criarClienteOllama(CONFIG, buscar).conversarJson(MENSAGENS, respostaSchema)
    expect(resposta).toEqual({ s: 'ok', q: 'geladeira Brastemp 400L 220V' })
    expect(buscar).toHaveBeenCalledTimes(2)
  })

  it('depois da segunda resposta inválida, desiste com erro', async () => {
    const buscar = vi.fn<typeof fetch>().mockImplementation(async () => comTexto(''))
    await expect(criarClienteOllama(CONFIG, buscar).conversarJson(MENSAGENS, respostaSchema)).rejects.toThrow(
      new ErroOllama('O modelo respondeu em formato inválido 2 vezes.'),
    )
    expect(buscar).toHaveBeenCalledTimes(2)
  })

  it('JSON fora do schema também conta como inválido', async () => {
    const buscar = vi.fn<typeof fetch>().mockImplementation(async () => comTexto('{"s":"talvez"}'))
    await expect(criarClienteOllama(CONFIG, buscar).conversarJson(MENSAGENS, respostaSchema)).rejects.toThrow(ErroOllama)
  })

  it('traduz falhas de rede, chave, limite e tempo para mensagens em português', async () => {
    const casos: [Parameters<ReturnType<typeof vi.fn<typeof fetch>>['mockImplementation']>[0], string][] = [
      [async () => Promise.reject(new TypeError('fetch failed')), 'Não foi possível conectar ao Ollama. Verifique a internet.'],
      [async () => Promise.reject(new DOMException('timeout', 'TimeoutError')), 'O Ollama não respondeu a tempo.'],
      [async () => json({ error: 'unauthorized' }, 401), 'Chave do Ollama recusada. Confira em Configurações.'],
      [async () => json({ error: 'too many requests' }, 429), 'Limite de uso do Ollama atingido. Tente mais tarde.'],
    ]
    for (const [falha, mensagem] of casos) {
      const buscar = vi.fn<typeof fetch>().mockImplementation(falha)
      await expect(criarClienteOllama(CONFIG, buscar).conversarJson(MENSAGENS, respostaSchema)).rejects.toThrow(new ErroOllama(mensagem))
    }
  })

  it('Ollama local funciona sem chave e sem cabeçalho de autorização', async () => {
    const buscar = vi.fn<typeof fetch>().mockImplementation(async () => comTexto('{"s":"q","t":"Qual a marca?"}'))
    const local = criarClienteOllama({ url: 'http://localhost:11434', chave: null, modelo: 'gpt-oss:20b' }, buscar)
    await expect(local.conversarJson(MENSAGENS, respostaSchema)).resolves.toEqual({ s: 'q', t: 'Qual a marca?' })
    expect(buscar.mock.calls[0]?.[0]).toBe('http://localhost:11434/api/chat')
    expect(buscar.mock.calls[0]?.[1]?.headers).not.toHaveProperty('Authorization')
  })

  it('aceita content nulo quando a resposta vem em tool_calls', async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(
      json({ message: { content: null, tool_calls: [{ function: { arguments: '{"s":"ok","q":"geladeira 400L"}' } }] } }),
    )
    await expect(criarClienteOllama(CONFIG, buscar).conversarJson(MENSAGENS, respostaSchema)).resolves.toEqual({ s: 'ok', q: 'geladeira 400L' })
  })

  it('sem chave, não chama a rede', async () => {
    const buscar = vi.fn<typeof fetch>()
    await expect(criarClienteOllama({ ...CONFIG, chave: null }, buscar).conversarJson(MENSAGENS, respostaSchema)).rejects.toThrow(
      'Chave do Ollama Cloud não configurada',
    )
    expect(buscar).not.toHaveBeenCalled()
  })
})

describe('verificar', () => {
  it('ok quando o modelo está na conta', async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(json({ models: [{ name: 'gpt-oss:120b' }, { name: 'gpt-oss:20b' }] }))
    await expect(criarClienteOllama(CONFIG, buscar).verificar()).resolves.toEqual({ ok: true })
    expect(buscar.mock.calls[0]?.[0]).toBe('https://ollama.com/api/tags')
  })

  it('explica quando falta o modelo, a chave ou a conexão', async () => {
    const semModelo = vi.fn<typeof fetch>().mockResolvedValue(json({ models: [{ name: 'gpt-oss:120b' }] }))
    await expect(criarClienteOllama(CONFIG, semModelo).verificar()).resolves.toEqual({
      ok: false,
      motivo: 'Modelo "gpt-oss:20b" não está disponível na sua conta.',
    })
    await expect(criarClienteOllama({ ...CONFIG, chave: null }, vi.fn()).verificar()).resolves.toEqual({
      ok: false,
      motivo: 'Chave do Ollama Cloud não configurada.',
    })
    const semRede = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed'))
    await expect(criarClienteOllama(CONFIG, semRede).verificar()).resolves.toEqual({
      ok: false,
      motivo: 'Não foi possível conectar ao Ollama. Verifique a internet.',
    })
  })
})
