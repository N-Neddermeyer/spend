import { z } from 'zod'
import { VALOR_MAXIMO } from './comum'

export const PRODUTO_MINIMO = 2
export const PRODUTO_MAXIMO = 120
export const produtoBuscadoSchema = z
  .string()
  .trim()
  .min(PRODUTO_MINIMO, 'Informe o produto')
  .max(PRODUTO_MAXIMO, `Use no máximo ${PRODUTO_MAXIMO} caracteres`)

// Oferta como chega da busca, antes de saber se bate com o que foi pedido.
export const ofertaSchema = z.object({
  titulo: z.string().min(1),
  // De onde veio o preço: oferta sem loja não vale (T-20).
  loja: z.string().trim().min(1),
  preco: z.number().int().positive().max(VALOR_MAXIMO),
  url: z.url().nullable(),
})

export const fonteDeOfertasSchema = z.enum(['google', 'apify'])

export const cotacaoSchema = z.object({
  produto: z.string(),
  fonte: fonteDeOfertasSchema,
  // Por que a reserva foi usada (ex.: captcha não resolvido); null quando o Google respondeu.
  aviso: z.string().nullable(),
  encontradas: z.number().int().nonnegative(),
  // As que valem para a busca (todos os termos, D34, ou conferidas pelo assistente, T-20),
  // sem as fora da curva, da mais barata para a mais cara.
  ofertas: z.array(ofertaSchema),
  // Valiam, mas o preço ficou fora da curva (IQR) e não entrou nas estatísticas.
  foraDaCurva: z.array(ofertaSchema),
  media: z.number().int().positive().nullable(),
  mediana: z.number().int().positive().nullable(),
  maximo: z.number().int().positive().nullable(),
  maisBarata: ofertaSchema.nullable(),
  // Menos de 3 preços nas estatísticas.
  baixaConfianca: z.boolean(),
  // Modelo que conferiu as ofertas; null quando valeu o filtro por termos (D34).
  modelo: z.string().min(1).nullable(),
})

export const tokenApifySchema = z
  .string()
  .trim()
  .regex(/^apify_api_[A-Za-z0-9]{20,}$/, 'Token da Apify inválido (começa com "apify_api_")')

export type Oferta = z.infer<typeof ofertaSchema>
export type FonteDeOfertas = z.infer<typeof fonteDeOfertasSchema>
export type Cotacao = z.infer<typeof cotacaoSchema>
