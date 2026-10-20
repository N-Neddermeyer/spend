import { z } from 'zod'
import { competenciaSchema, VALOR_MAXIMO } from './comum'
import { resumoMesSchema } from './dashboard'
import { ESCALA_PONTOS_BASE } from './impostos'
import { PARCELA_MINIMA, PARCELAS_MAXIMAS, parcelasCabemNoValor } from './parcelados'

const centavos = z.number().int()
const valorDaCompra = z.number().int().positive().max(VALOR_MAXIMO)

// Como a compra seria paga: à vista = 1× na data da compra (D7). Base da simulação (T-23)
// e da compra de um item da wishlist (T-22).
export const condicoesDaCompraObjeto = z.object({
  valorTotal: valorDaCompra,
  numParcelas: z.number().int().min(1).max(PARCELAS_MAXIMAS),
  dataPrimeiraParcela: z.iso.date(),
})
export const condicoesDaCompraSchema = condicoesDaCompraObjeto.refine(parcelasCabemNoValor, PARCELA_MINIMA)

// Percentuais em pontos-base (14,9% = 1490), como as alíquotas (D17).
export const cdiAnualSchema = z.number().int().min(0).max(ESCALA_PONTOS_BASE)
export const percentualDoCdiSchema = z.number().int().min(0).max(3 * ESCALA_PONTOS_BASE)
export const limiteParcelasSchema = z.number().int().min(1).max(ESCALA_PONTOS_BASE)

export const rendimentoSchema = z.object({ cdiAnual: cdiAnualSchema, percentualDoCdi: percentualDoCdiSchema })

// Configurações da T-24 (tela de Configurações): sem CDI não há comparação; sem limite, sem alerta.
export const financasSchema = z.object({
  cdiAnual: cdiAnualSchema.nullable(),
  percentualDoCdi: percentualDoCdiSchema,
  limiteParcelas: limiteParcelasSchema.nullable(),
})

export const comparacaoSchema = z.object({
  precoAVista: centavos,
  totalParcelado: centavos,
  valorPresente: centavos,
  maisBarato: z.enum(['avista', 'parcelado', 'empate']),
  diferenca: centavos,
})

// "Posso comprar?" (T-23): a mesma projeção sem e com a compra, sem gravar nada.
export const simulacaoSchema = z.object({
  antes: z.array(resumoMesSchema),
  depois: z.array(resumoMesSchema),
  // Primeiro mês com sobra negativa (meses sem tabela de imposto não contam).
  primeiroNegativoAntes: competenciaSchema.nullable(),
  primeiroNegativoDepois: competenciaSchema.nullable(),
  // Sem tabela de imposto não se sabe a sobra: a tela não pode dizer que "cabe".
  mesesSemTabela: z.array(competenciaSchema),
  // Limite de comprometimento (T-24): null quando não configurado.
  limiteParcelas: limiteParcelasSchema.nullable(),
  primeiroAcimaDoLimiteAntes: competenciaSchema.nullable(),
  primeiroAcimaDoLimiteDepois: competenciaSchema.nullable(),
  // À vista × parcelado (T-24): só para compra parcelada; `sem-cdi` pede o CDI em Configurações.
  comparacao: z.discriminatedUnion('tipo', [
    z.object({ tipo: z.literal('sem-cdi') }),
    comparacaoSchema.extend({ tipo: z.literal('ok'), rendimento: rendimentoSchema }),
  ]).nullable(),
})

export const entradaSimulacaoSchema = z.object({
  competencia: competenciaSchema,
  compra: condicoesDaCompraSchema,
  // Preço à vista para comparar com o parcelado; sem ele, vale o total (parcelado sem juros).
  precoAVista: valorDaCompra.nullable().default(null),
})

export type CondicoesDaCompra = z.infer<typeof condicoesDaCompraSchema>
export type Rendimento = z.infer<typeof rendimentoSchema>
export type Financas = z.infer<typeof financasSchema>
export type Simulacao = z.infer<typeof simulacaoSchema>
