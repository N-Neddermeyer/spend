import { z } from 'zod'
import { idSchema, VALOR_MAXIMO } from './comum'

export const novaCategoriaSchema = z.object({
  nome: z.string().trim().min(1).max(40),
  cor: z
    .string()
    .toLowerCase()
    .regex(/^#[0-9a-f]{6}$/, 'Cor no formato #rrggbb')
    .nullable()
    .default(null),
})

export const categoriaSchema = novaCategoriaSchema.extend({ id: idSchema })

export const novoGastoFixoSchema = z.object({
  nome: z.string().trim().min(1).max(60),
  valor: z.number().int().positive().max(VALOR_MAXIMO),
  diaVencimento: z.number().int().min(1).max(31),
  categoriaId: idSchema,
  ativo: z.boolean().default(true),
})

export const gastoFixoSchema = novoGastoFixoSchema.extend({ id: idSchema })

export type NovaCategoria = z.input<typeof novaCategoriaSchema>
export type Categoria = z.infer<typeof categoriaSchema>
export type NovoGastoFixo = z.input<typeof novoGastoFixoSchema>
export type GastoFixo = z.infer<typeof gastoFixoSchema>
