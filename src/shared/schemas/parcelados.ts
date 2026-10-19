import { z } from 'zod'
import { competenciaSchema, idSchema, VALOR_MAXIMO } from './comum'

export const PARCELAS_MAXIMAS = 120

export function competenciaDaPrimeiraParcela(dataPrimeiraParcela: string): string {
  return dataPrimeiraParcela.slice(0, 7)
}

// Fonte única da regra: usada pelo schema e pela mensagem do IPC de quitação.
export function quitacaoAntesDaPrimeiraParcela(dataPrimeiraParcela: string, quitadoEm: string | null): boolean {
  return quitadoEm !== null && quitadoEm < competenciaDaPrimeiraParcela(dataPrimeiraParcela)
}

// Cada parcela vale ao menos R$ 0,01: usada pelo parcelado e pela compra da wishlist (T-22).
export const PARCELA_MINIMA = { message: 'Cada parcela precisa valer ao menos R$ 0,01', path: ['numParcelas'] }
export function parcelasCabemNoValor({ valorTotal, numParcelas }: { valorTotal: number; numParcelas: number }): boolean {
  return valorTotal >= numParcelas
}

export const novoParceladoSchema = z
  .object({
    descricao: z.string().trim().min(1).max(80),
    valorTotal: z.number().int().positive().max(VALOR_MAXIMO),
    numParcelas: z.number().int().min(1).max(PARCELAS_MAXIMAS),
    dataPrimeiraParcela: z.iso.date(),
    origemWishlistId: idSchema.nullable().default(null),
    // Quitação antecipada (D27): competência em que o saldo restante foi pago de uma vez.
    quitadoEm: competenciaSchema.nullable().default(null),
  })
  .refine(parcelasCabemNoValor, PARCELA_MINIMA)
  .refine((parcelado) => !quitacaoAntesDaPrimeiraParcela(parcelado.dataPrimeiraParcela, parcelado.quitadoEm), {
    message: 'A quitação não pode ser antes da primeira parcela',
    path: ['quitadoEm'],
  })

export const parceladoSchema = novoParceladoSchema.and(z.object({ id: idSchema }))

export const situacaoParceladoSchema = z.object({
  parcelaAtual: z.number().int().nullable(),
  parcelasPagas: z.number().int(),
  parcelasRestantes: z.number().int(),
  saldoRestante: z.number().int(),
  encerrado: z.boolean(),
})

export const parceladoNoMesSchema = z.object({
  parcelado: parceladoSchema,
  situacao: situacaoParceladoSchema,
  valorNoMes: z.number().int(),
  ultimaCompetencia: competenciaSchema,
})

export type NovoParcelado = z.input<typeof novoParceladoSchema>
export type Parcelado = z.infer<typeof parceladoSchema>
export type SituacaoParcelado = z.infer<typeof situacaoParceladoSchema>
export type ParceladoNoMes = z.infer<typeof parceladoNoMesSchema>
