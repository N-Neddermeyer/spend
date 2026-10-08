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
  loja: z.string().min(1),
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
  // Só as que contêm todos os termos buscados, da mais barata para a mais cara.
  ofertas: z.array(ofertaSchema),
  media: z.number().int().positive().nullable(),
  maisBarata: ofertaSchema.nullable(),
})

export const tokenApifySchema = z
  .string()
  .trim()
  .regex(/^apify_api_[A-Za-z0-9]{20,}$/, 'Token da Apify inválido (começa com "apify_api_")')

export type Oferta = z.infer<typeof ofertaSchema>
export type FonteDeOfertas = z.infer<typeof fonteDeOfertasSchema>
export type Cotacao = z.infer<typeof cotacaoSchema>
