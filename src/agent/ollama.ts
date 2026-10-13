import { z } from 'zod'

// Cliente da API do Ollama (Ollama Cloud por padrão, D35). Toda saída do modelo é JSON
// validado por um schema zod, que também vira o `format` enviado ao modelo.
export interface ConfigOllama {
  url: string
  chave: string | null
  modelo: string
}

export interface Mensagem {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export type StatusOllama = { ok: true } | { ok: false; motivo: string }

export class ErroOllama extends Error {}

const TEMPO_LIMITE_MS = 60_000
const TEMPO_STATUS_MS = 10_000
// CLAUDE.md: JSON inválido gera 1 nova tentativa e depois erro.
const TENTATIVAS = 2

const respostaChatSchema = z.object({
  message: z.object({
    content: z.string().nullish(),
    // O gpt-oss às vezes entrega a resposta como chamada de ferramenta, com o JSON em `arguments` e o texto vazio.
    tool_calls: z.array(z.object({ function: z.object({ arguments: z.unknown() }) })).optional(),
  }),
})
const tagsSchema = z.object({ models: z.array(z.object({ name: z.string() })) })

type Buscar = typeof fetch

// Ollama local (D35) não usa chave; a nuvem exige.
function ehLocal(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(url)
}

function textoDaResposta(corpo: unknown): string {
  const lida = respostaChatSchema.safeParse(corpo)
  if (!lida.success) return ''
  const { content, tool_calls: chamadas } = lida.data.message
  if (content?.trim()) return content
  const argumentos = chamadas?.[0]?.function.arguments
  if (argumentos === undefined) return ''
  return typeof argumentos === 'string' ? argumentos : JSON.stringify(argumentos)
}

function lerJson(texto: string): unknown {
  try {
    return JSON.parse(texto)
  } catch {
    return undefined
  }
}

export function criarClienteOllama(config: ConfigOllama, buscar: Buscar = fetch) {
  const cabecalhos = {
    'Content-Type': 'application/json',
    ...(config.chave ? { Authorization: `Bearer ${config.chave}` } : {}),
  }

  async function requisitar(caminho: string, opcoes: RequestInit, limiteMs: number): Promise<unknown> {
    let resposta: Response
    try {
      resposta = await buscar(`${config.url}${caminho}`, { ...opcoes, headers: cabecalhos, signal: AbortSignal.timeout(limiteMs) })
    } catch (erro) {
      const estourou = erro instanceof Error && erro.name === 'TimeoutError'
      throw new ErroOllama(estourou ? 'O Ollama não respondeu a tempo.' : 'Não foi possível conectar ao Ollama. Verifique a internet.')
    }
    if (resposta.status === 401 || resposta.status === 403) throw new ErroOllama('Chave do Ollama recusada. Confira em Configurações.')
    if (resposta.status === 404) throw new ErroOllama(`Modelo "${config.modelo}" ou endereço do Ollama não encontrado.`)
    if (resposta.status === 429) throw new ErroOllama('Limite de uso do Ollama atingido. Tente mais tarde.')
    if (!resposta.ok) throw new ErroOllama(`O Ollama respondeu ${resposta.status}.`)
    try {
      return await resposta.json()
    } catch {
      throw new ErroOllama('Resposta inesperada do Ollama.')
    }
  }

  const exigeChave = !config.chave && !ehLocal(config.url)

  return {
    modelo: config.modelo,

    async verificar(): Promise<StatusOllama> {
      if (exigeChave) return { ok: false, motivo: 'Chave do Ollama Cloud não configurada.' }
      try {
        const tags = tagsSchema.safeParse(await requisitar('/api/tags', { method: 'GET' }, TEMPO_STATUS_MS))
        if (!tags.success) return { ok: false, motivo: 'Resposta inesperada do Ollama.' }
        const disponivel = tags.data.models.some(({ name }) => name === config.modelo)
        return disponivel ? { ok: true } : { ok: false, motivo: `Modelo "${config.modelo}" não está disponível na sua conta.` }
      } catch (erro) {
        if (erro instanceof ErroOllama) return { ok: false, motivo: erro.message }
        throw erro
      }
    },

    async conversarJson<T>(mensagens: Mensagem[], schema: z.ZodType<T>): Promise<T> {
      if (exigeChave) throw new ErroOllama('Chave do Ollama Cloud não configurada. Informe em Configurações.')
      const corpo = JSON.stringify({ model: config.modelo, stream: false, format: z.toJSONSchema(schema), messages: mensagens })
      for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
        const texto = textoDaResposta(await requisitar('/api/chat', { method: 'POST', body: corpo }, TEMPO_LIMITE_MS))
        const lida = schema.safeParse(lerJson(texto))
        if (lida.success) return lida.data
      }
      throw new ErroOllama(`O modelo respondeu em formato inválido ${TENTATIVAS} vezes.`)
    },
  }
}

export type ClienteOllama = ReturnType<typeof criarClienteOllama>
