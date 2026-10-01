import { z } from 'zod'
import { competenciaSchema, idSchema, VALOR_MENSAL_MAXIMO } from './comum'
import { detalheIrrfSchema, tipoImpostoSchema } from './impostos'

export const novaRendaSchema = z.object({
  vigenteDesde: z.iso.date(),
  salarioBruto: z.number().int().positive().max(VALOR_MENSAL_MAXIMO),
})

export const rendaSchema = novaRendaSchema.extend({ id: idSchema })

export const dependentesSchema = z.number().int().min(0).max(30)

export const salarioLiquidoSchema = z.object({
  salarioBruto: z.number().int(),
  inss: z.number().int(),
  irrf: detalheIrrfSchema,
  liquido: z.number().int(),
})

export const detalheRendaSchema = z.discriminatedUnion('status', [
  salarioLiquidoSchema.extend({
    status: z.literal('ok'),
    competencia: competenciaSchema,
    dependentes: dependentesSchema,
  }),
  z.object({ status: z.literal('sem-renda'), competencia: competenciaSchema }),
  z.object({ status: z.literal('sem-tabela'), competencia: competenciaSchema, tipo: tipoImpostoSchema }),
])

export type NovaRenda = z.infer<typeof novaRendaSchema>
export type Renda = z.infer<typeof rendaSchema>
export type SalarioLiquido = z.infer<typeof salarioLiquidoSchema>
export type DetalheRenda = z.infer<typeof detalheRendaSchema>
