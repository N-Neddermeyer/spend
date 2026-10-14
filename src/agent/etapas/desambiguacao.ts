import { z } from 'zod'
import type { ClienteOllama, Mensagem } from '../ollama'
import prompt from '../prompts/desambiguacao.md?raw'
import avisoDeLimite from '../prompts/desambiguacao-limite.md?raw'

// Uma cotação completa usa no máximo 4 chamadas: até 3 perguntas e a consulta final (D36).
// O prompt pede o limite, mas o modelo nem sempre obedece: depois da 3ª pergunta, o
// schema só aceita a consulta final, e o modelo não tem como perguntar de novo.
export const MAXIMO_DE_PERGUNTAS = 3

// Objeto plano no `format` (o que a Ollama Cloud aceitou nos testes); o refine exige o
// campo certo para cada "s" e faz uma resposta incompleta contar como JSON inválido.
const respostaSchema = z
  .object({ s: z.enum(['q', 'ok']), t: z.string().trim().min(1).optional(), q: z.string().trim().min(1).optional() })
  .refine((resposta) => (resposta.s === 'q' ? Boolean(resposta.t) : Boolean(resposta.q)), 'Falta a pergunta ou a consulta')
// Mesmo `format` plano das outras chamadas: com `const` (z.literal) a Ollama Cloud ficou lenta
// (19–43 s) e devolveu HTTP 500. A exigência de "ok" fica só na validação, e uma nova pergunta
// conta como JSON inválido (nova tentativa e depois erro).
const consultaFinalSchema = respostaSchema.refine((resposta) => resposta.s === 'ok', 'O limite de perguntas acabou')

export type Turno = { de: 'agente' | 'usuario'; texto: string }
export type Passo = { tipo: 'pergunta'; texto: string } | { tipo: 'consulta'; texto: string }

function mensagens(conversa: Turno[]): Mensagem[] {
  return [
    { role: 'system', content: prompt },
    ...conversa.map(({ de, texto }): Mensagem => (de === 'agente' ? { role: 'assistant', content: texto } : { role: 'user', content: texto })),
  ]
}

// `conversa` começa pelo produto digitado e alterna pergunta do agente e resposta do usuário.
// O limite conta os turnos do agente, então a conversa precisa ser a guardada no main (T-19).
export async function proximoPasso(cliente: ClienteOllama, conversa: Turno[]): Promise<Passo> {
  const perguntasFeitas = conversa.filter(({ de }) => de === 'agente').length
  if (perguntasFeitas >= MAXIMO_DE_PERGUNTAS) {
    const final = await cliente.conversarJson([...mensagens(conversa), { role: 'system', content: avisoDeLimite }], consultaFinalSchema)
    return { tipo: 'consulta', texto: final.q ?? '' }
  }

  const resposta = await cliente.conversarJson(mensagens(conversa), respostaSchema)
  return resposta.s === 'q' ? { tipo: 'pergunta', texto: resposta.t ?? '' } : { tipo: 'consulta', texto: resposta.q ?? '' }
}
