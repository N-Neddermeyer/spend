import { z } from 'zod'
import { competenciaSchema, idSchema, VALOR_MAXIMO } from './comum'
import { fonteDeOfertasSchema, ofertaSchema, produtoBuscadoSchema } from './cotacao'
import { ESCALA_PONTOS_BASE } from './impostos'
import { PARCELA_MINIMA, parcelasCabemNoValor } from './parcelados'
import { condicoesDaCompraObjeto } from './simulacao'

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

// Re-cotação (T-25, D44): aviso de cotação defasada a partir de N dias e de queda da mediana
// acima de X% (pontos-base) contra a cotação anterior.
export const diasParaRecotarSchema = z.number().int().min(1).max(365)
export const quedaMinimaSchema = z.number().int().min(1).max(ESCALA_PONTOS_BASE)
export const avisosDeCotacaoSchema = z.object({ diasParaRecotar: diasParaRecotarSchema, quedaMinima: quedaMinimaSchema })

export const quedaSchema = z.object({
  anterior: precoSchema,
  atual: precoSchema,
  percentual: z.number().int().min(1).max(ESCALA_PONTOS_BASE),
})

export const itemComCotacaoSchema = z.object({
  item: itemWishlistSchema,
  ultimaCotacao: cotacaoSalvaSchema.nullable(),
  // Só para itens desejados: última cotação com N dias ou mais.
  defasada: z.boolean(),
  // Só para itens desejados: queda da mediana da última cotação contra a anterior.
  queda: quedaSchema.nullable(),
})

// "Re-cotar agora": nada roda sem o Ollama; cada item defasado é re-cotado em sequência.
export const resultadoRecotacaoSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('sem-ollama'), motivo: z.string() }),
  z.object({
    tipo: z.literal('ok'),
    itens: z.array(
      z.object({
        id: idSchema,
        item: z.string(),
        // null quando nenhuma oferta valeu (a cotação não entra no histórico) ou houve erro.
        salva: cotacaoSalvaSchema.nullable(),
        erro: z.string().nullable(),
        queda: quedaSchema.nullable(),
      }),
    ),
  }),
])

// Compra de um item (T-22): vira parcelado com a descrição do item; à vista = 1× na data da compra (D7).
export const compraSchema = condicoesDaCompraObjeto.extend({ id: idSchema }).refine(parcelasCabemNoValor, PARCELA_MINIMA)

export type Especificacao = z.infer<typeof especificacaoSchema>
export type Prioridade = z.infer<typeof prioridadeSchema>
export type StatusWishlist = z.infer<typeof statusWishlistSchema>
export type NovoItemWishlist = z.input<typeof novoItemWishlistSchema>
export type ItemWishlist = z.infer<typeof itemWishlistSchema>
export type NovaCotacaoSalva = z.infer<typeof novaCotacaoSalvaSchema>
export type CotacaoSalva = z.infer<typeof cotacaoSalvaSchema>
export type ItemComCotacao = z.infer<typeof itemComCotacaoSchema>
export type AvisosDeCotacao = z.infer<typeof avisosDeCotacaoSchema>
export type QuedaDePreco = z.infer<typeof quedaSchema>
export type ResultadoRecotacao = z.infer<typeof resultadoRecotacaoSchema>
export type Compra = z.infer<typeof compraSchema>
