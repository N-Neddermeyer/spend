import { describe, expect, it, vi } from 'vitest'
import type { ClienteOllama } from '../ollama'
import prompt from '../prompts/desambiguacao.md?raw'
import { MAXIMO_DE_PERGUNTAS, proximoPasso, type Turno } from './desambiguacao'

function clienteQueResponde(...respostas: unknown[]) {
  const conversarJson = vi.fn(async (_mensagens: unknown, schema: { parse: (valor: unknown) => unknown }) => schema.parse(respostas.shift()))
  return { cliente: { modelo: 'gpt-oss:20b', verificar: vi.fn(), conversarJson } as unknown as ClienteOllama, conversarJson }
}

const conversaCom = (perguntas: number): Turno[] => {
  const turnos: Turno[] = [{ de: 'usuario', texto: 'geladeira' }]
  for (let i = 1; i <= perguntas; i++) turnos.push({ de: 'agente', texto: `{"s":"q","t":"Pergunta ${i}?"}` }, { de: 'usuario', texto: `resposta ${i}` })
  return turnos
}

describe('proximoPasso', () => {
  it('manda o prompt de sistema e a conversa, e devolve a pergunta', async () => {
    const { cliente, conversarJson } = clienteQueResponde({ s: 'q', t: 'Qual a marca?' })
    await expect(proximoPasso(cliente, conversaCom(0))).resolves.toEqual({ tipo: 'pergunta', texto: 'Qual a marca?' })
    const [mensagens] = conversarJson.mock.calls[0] ?? []
    expect(mensagens).toEqual([
      // O texto do prompt muda com os ajustes; o teste só confere que é o do arquivo versionado.
      { role: 'system', content: prompt },
      { role: 'user', content: 'geladeira' },
    ])
  })

  it('devolve a consulta final quando o modelo encerra', async () => {
    const { cliente } = clienteQueResponde({ s: 'ok', q: 'geladeira Brastemp 400L 220V' })
    await expect(proximoPasso(cliente, conversaCom(2))).resolves.toEqual({ tipo: 'consulta', texto: 'geladeira Brastemp 400L 220V' })
  })

  it(`depois de ${MAXIMO_DE_PERGUNTAS} perguntas, força a consulta final (4ª chamada no máximo)`, async () => {
    const { cliente, conversarJson } = clienteQueResponde({ s: 'ok', q: 'geladeira Brastemp 400 litros 220V' })
    await expect(proximoPasso(cliente, conversaCom(3))).resolves.toEqual({ tipo: 'consulta', texto: 'geladeira Brastemp 400 litros 220V' })
    const [mensagens, schema] = conversarJson.mock.calls[0] ?? []
    expect((mensagens as { content: string }[]).at(-1)?.content).toMatch(/^Question limit reached/)
    // O schema da 4ª chamada recusa uma nova pergunta.
    expect(() => schema?.parse({ s: 'q', t: 'Qual modelo?' })).toThrow()
  })

  it('resposta incompleta não passa no schema (vira JSON inválido e nova tentativa no cliente)', async () => {
    const { cliente, conversarJson } = clienteQueResponde({ s: 'ok' })
    await expect(proximoPasso(cliente, conversaCom(1))).rejects.toThrow()
    const [, schema] = conversarJson.mock.calls[0] ?? []
    expect(() => schema?.parse({ s: 'q' })).toThrow()
    expect(() => schema?.parse({ s: 'q', t: 'Qual a marca?' })).not.toThrow()
  })
})
