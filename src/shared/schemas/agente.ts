import { z } from 'zod'

export const chaveOllamaSchema = z
  .string()
  .trim()
  .min(20, 'Chave do Ollama muito curta')
  .max(200, 'Chave do Ollama muito longa')
  .regex(/^\S+$/, 'A chave não pode ter espaços')

export const statusAgenteSchema = z.object({
  modelo: z.string(),
  chaveConfigurada: z.boolean(),
  ok: z.boolean(),
  // Por que o agente não está disponível; null quando está ok.
  motivo: z.string().nullable(),
})

// Passo da conversa de desambiguação (D36): uma pergunta do assistente ou a busca final.
export const passoAgenteSchema = z.object({ tipo: z.enum(['pergunta', 'consulta']), texto: z.string().min(1) })
export const conversaIdSchema = z.string().min(1).max(100)
export const respostaAgenteSchema = z.string().trim().min(1, 'Responda ou use "tanto faz"').max(120, 'Use no máximo 120 caracteres')
export const TANTO_FAZ = 'tanto faz'

export type StatusAgente = z.infer<typeof statusAgenteSchema>
export type PassoAgente = z.infer<typeof passoAgenteSchema>
