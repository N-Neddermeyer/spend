import { z } from 'zod'
import { dependentesSchema } from './schemas/renda'

// Cada configuração: chave na tabela `config`, schema do valor e padrão quando não há linha.
export const CONFIGURACOES = {
  dependentesIrrf: { chave: 'dependentes_irrf', schema: dependentesSchema, padrao: 0 },
} as const satisfies Record<string, { chave: string; schema: z.ZodType; padrao: unknown }>

export type NomeConfiguracao = keyof typeof CONFIGURACOES
export type ValorConfiguracao<N extends NomeConfiguracao> = z.infer<(typeof CONFIGURACOES)[N]['schema']>
