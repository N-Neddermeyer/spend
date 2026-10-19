import { z } from 'zod'
import { competenciaSchema, VALOR_MAXIMO } from './comum'
import { resumoMesSchema } from './dashboard'
import { PARCELA_MINIMA, PARCELAS_MAXIMAS, parcelasCabemNoValor } from './parcelados'

// Como a compra seria paga: à vista = 1× na data da compra (D7). Base da simulação (T-23)
// e da compra de um item da wishlist (T-22).
export const condicoesDaCompraObjeto = z.object({
  valorTotal: z.number().int().positive().max(VALOR_MAXIMO),
  numParcelas: z.number().int().min(1).max(PARCELAS_MAXIMAS),
  dataPrimeiraParcela: z.iso.date(),
})
export const condicoesDaCompraSchema = condicoesDaCompraObjeto.refine(parcelasCabemNoValor, PARCELA_MINIMA)

// "Posso comprar?" (T-23): a mesma projeção sem e com a compra, sem gravar nada.
export const simulacaoSchema = z.object({
  antes: z.array(resumoMesSchema),
  depois: z.array(resumoMesSchema),
  // Primeiro mês com sobra negativa (meses sem tabela de imposto não contam).
  primeiroNegativoAntes: competenciaSchema.nullable(),
  primeiroNegativoDepois: competenciaSchema.nullable(),
  // Sem tabela de imposto não se sabe a sobra: a tela não pode dizer que "cabe".
  mesesSemTabela: z.array(competenciaSchema),
})

export type CondicoesDaCompra = z.infer<typeof condicoesDaCompraSchema>
export type Simulacao = z.infer<typeof simulacaoSchema>
