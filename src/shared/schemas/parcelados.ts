import { z } from 'zod'
import { competenciaSchema, idSchema, VALOR_MAXIMO } from './comum'

export const PARCELAS_MAXIMAS = 120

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
  .refine((parcelado) => parcelado.valorTotal >= parcelado.numParcelas, {
    message: 'Cada parcela precisa valer ao menos R$ 0,01',
    path: ['numParcelas'],
  })
  .refine((parcelado) => !parcelado.quitadoEm || parcelado.quitadoEm >= parcelado.dataPrimeiraParcela.slice(0, 7), {
    message: 'A quitação não pode ser antes da primeira parcela',
    path: ['quitadoEm'],
  })

export const parceladoSchema = novoParceladoSchema.and(z.object({ id: idSchema }))

export type NovoParcelado = z.input<typeof novoParceladoSchema>
export type Parcelado = z.infer<typeof parceladoSchema>
