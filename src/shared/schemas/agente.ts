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

export type StatusAgente = z.infer<typeof statusAgenteSchema>
