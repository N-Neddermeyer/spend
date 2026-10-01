import { z } from 'zod'
import { competenciaSchema, idSchema, vazioSchema } from './schemas/comum'
import { dependentesSchema, detalheRendaSchema, novaRendaSchema, rendaSchema } from './schemas/renda'

export const canais = {
  'app:ping': {
    entrada: z.object({ mensagem: z.string().min(1).max(100) }),
    saida: z.object({ resposta: z.string(), recebidoEm: z.string() }),
  },
  'renda:obter': {
    entrada: vazioSchema,
    saida: z.object({ historico: z.array(rendaSchema), dependentes: dependentesSchema }),
  },
  'renda:salvar': { entrada: novaRendaSchema, saida: rendaSchema },
  'renda:excluir': { entrada: z.object({ id: idSchema }), saida: vazioSchema },
  'renda:definirDependentes': { entrada: z.object({ dependentes: dependentesSchema }), saida: vazioSchema },
  'renda:detalhe': { entrada: z.object({ competencia: competenciaSchema }), saida: detalheRendaSchema },
} as const

export type Canais = typeof canais
export type NomeCanal = keyof Canais
export type Entrada<C extends NomeCanal> = z.input<Canais[C]['entrada']>
export type EntradaValidada<C extends NomeCanal> = z.output<Canais[C]['entrada']>
export type Saida<C extends NomeCanal> = z.output<Canais[C]['saida']>

export type Resultado<T> = { ok: true; dados: T } | { ok: false; erro: string }

export interface ApiSpend {
  invocar<C extends NomeCanal>(canal: C, entrada: Entrada<C>): Promise<Resultado<Saida<C>>>
}
