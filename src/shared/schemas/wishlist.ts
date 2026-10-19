import { z } from 'zod'
import { competenciaSchema, idSchema, VALOR_MAXIMO } from './comum'
import { fonteDeOfertasSchema, ofertaSchema, produtoBuscadoSchema } from './cotacao'
import { PARCELA_MINIMA, PARCELAS_MAXIMAS, parcelasCabemNoValor } from './parcelados'

export const PRIORIDADES = ['alta', 'media', 'baixa'] as const
export const STATUS_WISHLIST = ['desejado', 'comprado', 'desistiu'] as const
// "comprado" só vem do fluxo de compra (T-22), que também cria o parcelado (CLAUDE.md).
export const STATUS_EDITAVEIS = ['desejado', 'desistiu'] as const

export const prioridadeSchema = z.enum(PRIORIDADES)
export const statusWishlistSchema = z.enum(STATUS_WISHLIST)

// Refinada pelo agente (T-19); hoje só a consulta usada na busca de preço.
export const especificacaoSchema = z.object({ consulta: produtoBuscadoSchema })

export const ITEM_MAXIMO = 80

export const novoItemWishlistSchema = z.object({
  item: z.string().trim().min(1, 'Informe o item').max(ITEM_MAXIMO, `Use no máximo ${ITEM_MAXIMO} caracteres`),
  prioridade: prioridadeSchema.default('media'),
  prazoDesejado: competenciaSchema.nullable().default(null),
  status: z.enum(STATUS_EDITAVEIS).default('desejado'),
  especificacao: especificacaoSchema.nullable().default(null),
})

export const itemWishlistSchema = z.object({
  id: idSchema,
  item: z.string(),
  prioridade: prioridadeSchema,
  prazoDesejado: competenciaSchema.nullable(),
  status: statusWishlistSchema,
  especificacao: especificacaoSchema.nullable(),
  criadoEm: z.iso.date(),
})

const precoSchema = z.number().int().positive().max(VALOR_MAXIMO)

export const novaCotacaoSalvaSchema = z.object({
  consulta: produtoBuscadoSchema,
  fonte: fonteDeOfertasSchema,
  minimo: precoSchema,
  media: precoSchema,
  mediana: precoSchema,
  maximo: precoSchema,
  // As ofertas que entraram no cálculo: de onde veio cada preço (loja, url).
  ofertas: z.array(ofertaSchema).min(1),
  // Quem conferiu as ofertas (T-20); null no filtro por termos (D34). A consulta guarda os termos usados.
  modelo: z.string().trim().min(1).nullable(),
  baixaConfianca: z.boolean(),
})

// O banco também confere (CHECK); aqui a mensagem é clara antes de chegar nele.
const estatisticasCoerentes = (cotacao: NovaCotacaoSalva) =>
  cotacao.minimo <= Math.min(cotacao.media, cotacao.mediana) && Math.max(cotacao.media, cotacao.mediana) <= cotacao.maximo
export const novaCotacaoValidaSchema = novaCotacaoSalvaSchema.refine(estatisticasCoerentes, 'Estatísticas da cotação incoerentes')

export const cotacaoSalvaSchema = novaCotacaoSalvaSchema.extend({
  id: idSchema,
  wishlistId: idSchema,
  consultadoEm: z.iso.datetime(),
})

export const itemComCotacaoSchema = z.object({
  item: itemWishlistSchema,
  ultimaCotacao: cotacaoSalvaSchema.nullable(),
})

// Compra de um item (T-22): vira parcelado com a descrição do item; à vista = 1× na data da compra (D7).
export const compraSchema = z
  .object({
    id: idSchema,
    valorTotal: z.number().int().positive().max(VALOR_MAXIMO),
    numParcelas: z.number().int().min(1).max(PARCELAS_MAXIMAS),
    dataPrimeiraParcela: z.iso.date(),
  })
  .refine(parcelasCabemNoValor, PARCELA_MINIMA)

export type Especificacao = z.infer<typeof especificacaoSchema>
export type Prioridade = z.infer<typeof prioridadeSchema>
export type StatusWishlist = z.infer<typeof statusWishlistSchema>
export type NovoItemWishlist = z.input<typeof novoItemWishlistSchema>
export type ItemWishlist = z.infer<typeof itemWishlistSchema>
export type NovaCotacaoSalva = z.infer<typeof novaCotacaoSalvaSchema>
export type CotacaoSalva = z.infer<typeof cotacaoSalvaSchema>
export type ItemComCotacao = z.infer<typeof itemComCotacaoSchema>
export type Compra = z.infer<typeof compraSchema>
