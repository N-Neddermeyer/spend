import { z } from 'zod'
import { dependentesSchema } from './schemas/renda'

// Cada configuração: chave na tabela `config`, schema do valor e padrão quando não há linha.
export const CONFIGURACOES = {
  dependentesIrrf: { chave: 'dependentes_irrf', schema: dependentesSchema, padrao: 0 },
  // Cifrado pelo safeStorage do sistema (DPAPI no Windows), em base64; nunca o token em texto.
  tokenApifyCifrado: { chave: 'apify_token_cifrado', schema: z.string().min(1).nullable(), padrao: null },
  chaveOllamaCifrada: { chave: 'ollama_chave_cifrada', schema: z.string().min(1).nullable(), padrao: null },
  // D35: Ollama Cloud com gpt-oss:20b. A URL aceita um Ollama local (http://localhost:11434) sem mudar código.
  ollamaUrl: { chave: 'ollama_url', schema: z.url(), padrao: 'https://ollama.com' },
  ollamaModelo: { chave: 'ollama_modelo', schema: z.string().min(1), padrao: 'gpt-oss:20b' },
} as const satisfies Record<string, { chave: string; schema: z.ZodType; padrao: unknown }>

export type NomeConfiguracao = keyof typeof CONFIGURACOES
export type ValorConfiguracao<N extends NomeConfiguracao> = z.infer<(typeof CONFIGURACOES)[N]['schema']>
