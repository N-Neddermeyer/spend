import { z } from 'zod'
import { competenciaSchema, idSchema, vazioSchema } from './schemas/comum'
import {
  categoriaSchema,
  gastoFixoSchema,
  novaCategoriaSchema,
  novoGastoFixoSchema,
} from './schemas/gastos-fixos'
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
  'gastosFixos:listar': {
    entrada: vazioSchema,
    saida: z.object({
      gastos: z.array(gastoFixoSchema),
      categorias: z.array(categoriaSchema),
      totalMensal: z.number().int(),
    }),
  },
  'gastosFixos:salvar': {
    entrada: novoGastoFixoSchema.extend({ id: idSchema.optional() }),
    saida: gastoFixoSchema,
  },
  'gastosFixos:excluir': { entrada: z.object({ id: idSchema }), saida: vazioSchema },
  'categorias:criar': { entrada: novaCategoriaSchema, saida: categoriaSchema },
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
