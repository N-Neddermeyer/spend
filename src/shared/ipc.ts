import { z } from 'zod'

export const canais = {
  'app:ping': {
    entrada: z.object({ mensagem: z.string().min(1).max(100) }),
    saida: z.object({ resposta: z.string(), recebidoEm: z.string() }),
  },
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
