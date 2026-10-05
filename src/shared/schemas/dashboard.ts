import { z } from 'zod'
import { salarioRecebidoSchema } from './renda'

const centavos = z.number().int()

export const resumoMesSchema = salarioRecebidoSchema.extend({
  liquido: centavos,
  gastosFixos: centavos,
  parcelas: centavos,
  comprometido: centavos,
  sobra: centavos,
})

export const idNoFluxoSchema = z.enum(['bruto', 'impostos', 'liquido', 'deficit', 'gastosFixos', 'parcelas', 'sobra'])

export const fluxoSchema = z.object({
  nos: z.array(z.object({ id: idNoFluxoSchema, rotulo: z.string() })),
  ligacoes: z.array(z.object({ de: idNoFluxoSchema, para: idNoFluxoSchema, valor: centavos })),
})

export const dashboardSchema = z.object({
  resumo: resumoMesSchema,
  fluxo: fluxoSchema,
  projecao: z.array(resumoMesSchema),
})

export type ResumoMes = z.infer<typeof resumoMesSchema>
export type IdNoFluxo = z.infer<typeof idNoFluxoSchema>
export type Fluxo = z.infer<typeof fluxoSchema>
export type Dashboard = z.infer<typeof dashboardSchema>
