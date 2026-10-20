import { z } from 'zod'
import { ESCALA_PONTOS_BASE } from './impostos'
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

// Parcelas do mês acima do limite de comprometimento (T-24), em pontos-base; o percentual
// é null quando não há líquido positivo (qualquer parcela passa do limite).
export const alertaLimiteSchema = z.object({
  limite: z.number().int().min(1).max(ESCALA_PONTOS_BASE),
  percentual: z.number().int().nonnegative().nullable(),
})

export const dashboardSchema = z.object({
  resumo: resumoMesSchema,
  fluxo: fluxoSchema,
  projecao: z.array(resumoMesSchema),
  alertaLimite: alertaLimiteSchema.nullable(),
})

export type ResumoMes = z.infer<typeof resumoMesSchema>
export type IdNoFluxo = z.infer<typeof idNoFluxoSchema>
export type Fluxo = z.infer<typeof fluxoSchema>
export type AlertaLimite = z.infer<typeof alertaLimiteSchema>
export type Dashboard = z.infer<typeof dashboardSchema>
