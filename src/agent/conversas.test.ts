import { describe, expect, it, vi } from 'vitest'
import { ConversaInexistente, ConversaOcupada, criarConversas } from './conversas'
import type { Passo, Turno } from './etapas/desambiguacao'
import { ErroOllama, type ClienteOllama } from './ollama'

const cliente = { modelo: 'gpt-oss:20b' } as unknown as ClienteOllama
const pergunta = (texto: string): Passo => ({ tipo: 'pergunta', texto })
const consulta = (texto: string): Passo => ({ tipo: 'consulta', texto })

// `proximo` falso: devolve os passos na ordem e guarda uma cópia de cada conversa recebida.
function proximoFalso(...passos: (Passo | Error)[]) {
  const recebidas: Turno[][] = []
  const proximo = vi.fn(async (_cliente: ClienteOllama, conversa: Turno[]): Promise<Passo> => {
    recebidas.push(structuredClone(conversa))
    const passo = passos.shift()
    if (!passo) throw new Error('passo não previsto no teste')
    if (passo instanceof Error) throw passo
    return passo
  })
  return { proximo, recebidas }
}

function ids() {
  let n = 0
  return () => `c${++n}`
}

describe('criarConversas', () => {
  it('iniciar manda só o produto e devolve a pergunta com um id', async () => {
    const { proximo, recebidas } = proximoFalso(pergunta('Qual a marca?'))
    const conversas = criarConversas({ proximo, gerarId: ids() })
    await expect(conversas.iniciar(cliente, 'geladeira')).resolves.toEqual({ id: 'c1', passo: pergunta('Qual a marca?') })
    expect(recebidas).toEqual([[{ de: 'usuario', texto: 'geladeira' }]])
  })

  it('responder acumula os turnos na ordem, com a pergunta no JSON do modelo', async () => {
    const { proximo, recebidas } = proximoFalso(pergunta('Qual a marca?'), pergunta('Qual a capacidade?'), consulta('geladeira Brastemp 400L'))
    const conversas = criarConversas({ proximo, gerarId: ids() })
    const { id } = await conversas.iniciar(cliente, 'geladeira')
    await expect(conversas.responder(cliente, id, 'Brastemp')).resolves.toEqual({ passo: pergunta('Qual a capacidade?') })
    await expect(conversas.responder(cliente, id, '400 litros')).resolves.toEqual({ passo: consulta('geladeira Brastemp 400L') })
    expect(recebidas[2]).toEqual([
      { de: 'usuario', texto: 'geladeira' },
      { de: 'agente', texto: '{"s":"q","t":"Qual a marca?"}' },
      { de: 'usuario', texto: 'Brastemp' },
      { de: 'agente', texto: '{"s":"q","t":"Qual a capacidade?"}' },
      { de: 'usuario', texto: '400 litros' },
    ])
  })

  it('a consulta encerra a conversa: responder depois lança ConversaInexistente', async () => {
    const { proximo } = proximoFalso(pergunta('Qual a marca?'), consulta('geladeira Brastemp'))
    const conversas = criarConversas({ proximo, gerarId: ids() })
    const { id } = await conversas.iniciar(cliente, 'geladeira')
    await conversas.responder(cliente, id, 'Brastemp')
    await expect(conversas.responder(cliente, id, 'de novo')).rejects.toThrow(ConversaInexistente)
    expect(proximo).toHaveBeenCalledTimes(2)
  })

  it('consulta já na 1ª chamada não deixa conversa aberta', async () => {
    const { proximo } = proximoFalso(consulta('iPhone 15 128GB'))
    const conversas = criarConversas({ proximo, gerarId: ids() })
    const { id, passo } = await conversas.iniciar(cliente, 'iPhone 15 128GB')
    expect(passo).toEqual(consulta('iPhone 15 128GB'))
    await expect(conversas.responder(cliente, id, 'x')).rejects.toThrow(ConversaInexistente)
  })

  it('id desconhecido lança ConversaInexistente com mensagem em português, sem chamar o modelo', async () => {
    const { proximo } = proximoFalso()
    const conversas = criarConversas({ proximo })
    await expect(conversas.responder(cliente, 'nao-existe', 'Brastemp')).rejects.toThrow('Esta conversa já terminou ou expirou. Comece de novo.')
    expect(proximo).not.toHaveBeenCalled()
  })

  it('erro do proximo mantém a conversa aberta sem perder nem duplicar a resposta', async () => {
    const { proximo, recebidas } = proximoFalso(pergunta('Qual a marca?'), new ErroOllama('O Ollama não respondeu a tempo.'), pergunta('Qual a voltagem?'))
    const conversas = criarConversas({ proximo, gerarId: ids() })
    const { id } = await conversas.iniciar(cliente, 'geladeira')
    await expect(conversas.responder(cliente, id, 'Brastemp')).rejects.toThrow(ErroOllama)
    await expect(conversas.responder(cliente, id, 'Brastemp')).resolves.toEqual({ passo: pergunta('Qual a voltagem?') })
    const esperada: Turno[] = [
      { de: 'usuario', texto: 'geladeira' },
      { de: 'agente', texto: '{"s":"q","t":"Qual a marca?"}' },
      { de: 'usuario', texto: 'Brastemp' },
    ]
    expect(recebidas[1]).toEqual(esperada)
    expect(recebidas[2]).toEqual(esperada)
  })

  it('recusa uma segunda resposta enquanto a primeira está em andamento', async () => {
    let liberar: (passo: Passo) => void = () => undefined
    const proximo = vi
      .fn<(cliente: ClienteOllama, conversa: Turno[]) => Promise<Passo>>()
      .mockResolvedValueOnce(pergunta('Qual a marca?'))
      .mockImplementationOnce(() => new Promise<Passo>((resolver) => (liberar = resolver)))
    const conversas = criarConversas({ proximo, gerarId: ids() })
    await conversas.iniciar(cliente, 'geladeira')

    const primeira = conversas.responder(cliente, 'c1', 'Brastemp')
    await expect(conversas.responder(cliente, 'c1', 'Brastemp')).rejects.toThrow(ConversaOcupada)
    liberar(consulta('geladeira Brastemp'))
    await expect(primeira).resolves.toEqual({ passo: consulta('geladeira Brastemp') })
    expect(proximo).toHaveBeenCalledTimes(2)
  })

  it('erro no iniciar não abre conversa', async () => {
    const { proximo } = proximoFalso(new ErroOllama('falhou'))
    const conversas = criarConversas({ proximo, gerarId: ids() })
    await expect(conversas.iniciar(cliente, 'geladeira')).rejects.toThrow(ErroOllama)
    await expect(conversas.responder(cliente, 'c1', 'x')).rejects.toThrow(ConversaInexistente)
  })

  it('passando do limite de abertas, descarta a mais antiga', async () => {
    const { proximo } = proximoFalso(pergunta('P1?'), pergunta('P2?'), pergunta('P3?'), pergunta('P2b?'), pergunta('P3b?'))
    const conversas = criarConversas({ proximo, gerarId: ids(), maximoAbertas: 2 })
    await conversas.iniciar(cliente, 'a')
    await conversas.iniciar(cliente, 'b')
    await conversas.iniciar(cliente, 'c')
    await expect(conversas.responder(cliente, 'c1', 'x')).rejects.toThrow(ConversaInexistente)
    await expect(conversas.responder(cliente, 'c2', 'x')).resolves.toEqual({ passo: pergunta('P2b?') })
    await expect(conversas.responder(cliente, 'c3', 'x')).resolves.toEqual({ passo: pergunta('P3b?') })
  })

  it('usa randomUUID como id padrão', async () => {
    const { proximo } = proximoFalso(pergunta('Qual a marca?'))
    const { id } = await criarConversas({ proximo }).iniciar(cliente, 'geladeira')
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})
