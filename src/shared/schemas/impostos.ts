import { z } from 'zod'

const centavos = z.number().int().nonnegative()
const dataIso = z.iso.date()

// Alíquotas e coeficientes não são inteiros (7,5%, 0,133145); guardá-los como inteiros
// em escala fixa evita float em qualquer cálculo monetário.
export const ESCALA_PONTOS_BASE = 10_000
export const ESCALA_COEFICIENTE = 1_000_000
const pontosBase = z.number().int().min(0).max(ESCALA_PONTOS_BASE)
const coeficiente = z.number().int().nonnegative()

function limitesCrescentes(faixas: readonly { ate: number | null }[]): boolean {
  return faixas.every((faixa, indice) => {
    const anterior = faixas[indice - 1]
    if (indice === 0 || !anterior) return true
    return anterior.ate !== null && (faixa.ate === null || faixa.ate > anterior.ate)
  })
}

const MENSAGEM_ORDEM = 'Faixas devem estar em ordem crescente; só a última pode não ter limite'

export const faixaInssSchema = z.object({
  ate: centavos,
  aliquotaPontosBase: pontosBase,
})

export const parametrosInssSchema = z.object({
  faixas: z.array(faixaInssSchema).min(1).refine(limitesCrescentes, MENSAGEM_ORDEM),
})

export const faixaIrrfSchema = z.object({
  ate: centavos.nullable(),
  aliquotaPontosBase: pontosBase,
  deducao: centavos,
})

// Redução do IRRF (Lei 15.270/2025) calculada sobre o rendimento tributável bruto:
// até isencaoTotalAte reduz até reducaoMaximaIsencao (zera o imposto); até reducaoParcialAte
// reduz (constante − coeficiente × rendimento); acima disso não há redução.
export const redutorIrrfSchema = z
  .object({
    isencaoTotalAte: centavos,
    reducaoMaximaIsencao: centavos,
    reducaoParcialAte: centavos,
    constante: centavos,
    coeficienteMilionesimos: coeficiente,
  })
  .refine((redutor) => redutor.reducaoParcialAte >= redutor.isencaoTotalAte, {
    message: 'Limite da redução parcial deve ser maior ou igual ao da isenção total',
  })

export const parametrosIrrfSchema = z.object({
  faixas: z
    .array(faixaIrrfSchema)
    .min(1)
    .refine(limitesCrescentes, MENSAGEM_ORDEM)
    .refine((faixas) => faixas.at(-1)?.ate === null, 'A última faixa do IRRF não tem limite'),
  deducaoPorDependente: centavos,
  descontoSimplificado: centavos,
  redutor: redutorIrrfSchema.nullable(),
})

export const tabelaImpostoSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('INSS'), vigenteDesde: dataIso, parametros: parametrosInssSchema }),
  z.object({ tipo: z.literal('IRRF'), vigenteDesde: dataIso, parametros: parametrosIrrfSchema }),
])

export const tipoImpostoSchema = z.enum(['INSS', 'IRRF'])

export const detalheIrrfSchema = z.object({
  deducaoAplicada: z.enum(['legal', 'simplificada']),
  deducao: z.number().int(),
  base: z.number().int(),
  impostoTabela: z.number().int(),
  reducao: z.number().int(),
  irrf: z.number().int(),
})

export type DetalheIrrf = z.infer<typeof detalheIrrfSchema>

export type TipoImposto = z.infer<typeof tipoImpostoSchema>
export type TabelaImposto = z.infer<typeof tabelaImpostoSchema>
export type TabelaInss = Extract<TabelaImposto, { tipo: 'INSS' }>
export type TabelaIrrf = Extract<TabelaImposto, { tipo: 'IRRF' }>
export type ParametrosInss = z.infer<typeof parametrosInssSchema>
export type ParametrosIrrf = z.infer<typeof parametrosIrrfSchema>
