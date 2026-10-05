import { z } from 'zod'
import { competenciaSchema, idSchema, VALOR_MAXIMO } from './comum'
import { detalheIrrfSchema, tipoImpostoSchema } from './impostos'

export const novaRendaSchema = z.object({
  vigenteDesde: z.iso.date(),
  salarioBruto: z.number().int().positive().max(VALOR_MAXIMO),
})

export const rendaSchema = novaRendaSchema.extend({ id: idSchema })

export const dependentesSchema = z.number().int().min(0).max(30)

export const salarioLiquidoSchema = z.object({
  salarioBruto: z.number().int(),
  inss: z.number().int(),
  irrf: detalheIrrfSchema,
  liquido: z.number().int(),
})

export const avisoSalarioSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('sem-renda') }),
  z.object({ tipo: z.literal('sem-tabela'), imposto: tipoImpostoSchema }),
])

// Regime de caixa (D1/D30): o salário recebido em `competencia` foi trabalhado em
// `competenciaDoSalario` (mês anterior). Usado pela tela de Renda e pelo dashboard.
export const salarioRecebidoSchema = z.object({
  competencia: competenciaSchema,
  competenciaDoSalario: competenciaSchema,
  salario: salarioLiquidoSchema.nullable(),
  aviso: avisoSalarioSchema.nullable(),
})

export const detalheRendaSchema = salarioRecebidoSchema.extend({ dependentes: dependentesSchema })

export type NovaRenda = z.infer<typeof novaRendaSchema>
export type Renda = z.infer<typeof rendaSchema>
export type SalarioLiquido = z.infer<typeof salarioLiquidoSchema>
export type AvisoSalario = z.infer<typeof avisoSalarioSchema>
export type SalarioRecebido = z.infer<typeof salarioRecebidoSchema>
export type DetalheRenda = z.infer<typeof detalheRendaSchema>
