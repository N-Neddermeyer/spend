import { z } from 'zod'
import { corSchema } from './comum'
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

export const idBaseDoFluxoSchema = z.enum(['bruto', 'impostos', 'liquido', 'deficit', 'gastosFixos', 'parcelas', 'sobra'])
// Ramos dos Gastos fixos e das Parcelas: um nó por gasto ou parcelado (pelo id) e "outros" para o resto.
export const GRUPOS_DO_FLUXO = ['gastosFixos', 'parcelas'] as const
// O templateLiteral dá o tipo; a regex recusa id 0, negativo, com zero à esquerda ou com mais de 15 dígitos.
export const idItemDoFluxoSchema = z
  .templateLiteral([z.enum(GRUPOS_DO_FLUXO), ':', z.union([z.number(), z.literal('outros')])])
  .refine((id) => /^(gastosFixos|parcelas):([1-9]\d{0,14}|outros)$/.test(id))
export const idNoFluxoSchema = z.union([idBaseDoFluxoSchema, idItemDoFluxoSchema])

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

// Gráficos do Dashboard editados pela engrenagem (T-26, D45). Cor ausente = acento do tema.
// Deslocamento do nó do Sankey em fração da área do gráfico (vale em qualquer tamanho de janela).
export const deslocamentoSchema = z.object({ dx: z.number().min(-1).max(1), dy: z.number().min(-1).max(1) })
export const BARRAS_DA_PROJECAO = ['positiva', 'negativa'] as const
export const personalizacaoDashboardSchema = z.object({
  coresSankey: z.partialRecord(idNoFluxoSchema, corSchema),
  posicoesSankey: z.partialRecord(idNoFluxoSchema, deslocamentoSchema),
  coresProjecao: z.partialRecord(z.enum(BARRAS_DA_PROJECAO), corSchema),
})

export type ResumoMes = z.infer<typeof resumoMesSchema>
export type IdBaseDoFluxo = z.infer<typeof idBaseDoFluxoSchema>
export type GrupoDoFluxo = (typeof GRUPOS_DO_FLUXO)[number]
export type IdNoFluxo = z.infer<typeof idNoFluxoSchema>
export type Fluxo = z.infer<typeof fluxoSchema>
export type AlertaLimite = z.infer<typeof alertaLimiteSchema>
export type Dashboard = z.infer<typeof dashboardSchema>
export type Deslocamento = z.infer<typeof deslocamentoSchema>
export type BarraDaProjecao = (typeof BARRAS_DA_PROJECAO)[number]
export type PersonalizacaoDashboard = z.infer<typeof personalizacaoDashboardSchema>
