import { z } from 'zod'
import {
  chaveOllamaSchema,
  conversaIdSchema,
  passoAgenteSchema,
  respostaAgenteSchema,
  statusAgenteSchema,
} from './schemas/agente'
import { competenciaSchema, idSchema, vazioSchema } from './schemas/comum'
import { cotacaoSchema, produtoBuscadoSchema, tokenApifySchema } from './schemas/cotacao'
import type { EtapaDaCotacao } from './progresso'
import { dashboardSchema, personalizacaoDashboardSchema } from './schemas/dashboard'
import {
  categoriaSchema,
  gastoFixoSchema,
  novaCategoriaSchema,
  novoGastoFixoSchema,
} from './schemas/gastos-fixos'
import { novoParceladoSchema, parceladoNoMesSchema, parceladoSchema } from './schemas/parcelados'
import { dependentesSchema, detalheRendaSchema, novaRendaSchema, rendaSchema } from './schemas/renda'
import { entradaSimulacaoSchema, financasSchema, simulacaoSchema } from './schemas/simulacao'
import { temaSchema } from './schemas/tema'
import {
  avisosDeCotacaoSchema,
  compraSchema,
  cotacaoSalvaSchema,
  itemComCotacaoSchema,
  itemWishlistSchema,
  novoItemWishlistSchema,
  resultadoRecotacaoSchema,
  statusWishlistSchema,
} from './schemas/wishlist'

export const canais = {
  'app:ping': {
    entrada: z.object({ mensagem: z.string().min(1).max(100) }),
    saida: z.object({ resposta: z.string(), recebidoEm: z.string() }),
  },
  'renda:obter': {
    entrada: vazioSchema,
    saida: z.object({ historico: z.array(rendaSchema), dependentes: dependentesSchema }),
  },
  'renda:salvar': { entrada: novaRendaSchema, saida: rendaSchema },
  'renda:excluir': { entrada: z.object({ id: idSchema }), saida: vazioSchema },
  'renda:definirDependentes': { entrada: z.object({ dependentes: dependentesSchema }), saida: vazioSchema },
  'renda:detalhe': { entrada: z.object({ competencia: competenciaSchema }), saida: detalheRendaSchema },
  'gastosFixos:listar': {
    entrada: vazioSchema,
    saida: z.object({
      gastos: z.array(gastoFixoSchema),
      categorias: z.array(categoriaSchema),
      totalMensal: z.number().int(),
    }),
  },
  'gastosFixos:salvar': {
    entrada: novoGastoFixoSchema.extend({ id: idSchema.optional() }),
    saida: gastoFixoSchema,
  },
  'gastosFixos:excluir': { entrada: z.object({ id: idSchema }), saida: vazioSchema },
  'categorias:criar': { entrada: novaCategoriaSchema, saida: categoriaSchema },
  'parcelados:listar': {
    entrada: z.object({ competencia: competenciaSchema }),
    saida: z.object({ itens: z.array(parceladoNoMesSchema), totalNoMes: z.number().int() }),
  },
  'parcelados:salvar': {
    entrada: novoParceladoSchema.and(z.object({ id: idSchema.optional() })),
    saida: parceladoSchema,
  },
  'parcelados:excluir': { entrada: z.object({ id: idSchema }), saida: vazioSchema },
  'parcelados:quitar': {
    entrada: z.object({ id: idSchema, competencia: competenciaSchema.nullable() }),
    saida: parceladoSchema,
  },
  'dashboard:obter': { entrada: z.object({ competencia: competenciaSchema }), saida: dashboardSchema },
  // Projeção de 12 meses a partir de `competencia`, sem e com a compra (T-23); não grava.
  'dashboard:simular': { entrada: entradaSimulacaoSchema, saida: simulacaoSchema },
  // Cores do Sankey e da projeção e posições dos nós do Sankey (T-26); grava o conjunto inteiro.
  'dashboard:obterPersonalizacao': { entrada: vazioSchema, saida: personalizacaoDashboardSchema },
  'dashboard:definirPersonalizacao': { entrada: personalizacaoDashboardSchema, saida: personalizacaoDashboardSchema },
  // Tema do app (T-26): Padrão, Claro ou Escuro.
  'config:obterTema': { entrada: vazioSchema, saida: temaSchema },
  'config:definirTema': { entrada: z.object({ tema: temaSchema }), saida: temaSchema },
  // CDI, % do CDI e limite de comprometimento (T-24).
  'config:obterFinancas': { entrada: vazioSchema, saida: financasSchema },
  'config:definirFinancas': { entrada: financasSchema, saida: financasSchema },
  'cotacao:pesquisar': { entrada: z.object({ produto: produtoBuscadoSchema }), saida: cotacaoSchema },
  'config:obterApify': { entrada: vazioSchema, saida: z.object({ tokenConfigurado: z.boolean() }) },
  'config:definirTokenApify': { entrada: z.object({ token: tokenApifySchema.nullable() }), saida: vazioSchema },
  'wishlist:listar': {
    entrada: z.object({ status: statusWishlistSchema.nullable() }),
    saida: z.array(itemComCotacaoSchema),
  },
  'wishlist:salvar': {
    entrada: novoItemWishlistSchema.omit({ especificacao: true }).extend({ id: idSchema.optional() }),
    saida: itemWishlistSchema,
  },
  'wishlist:excluir': { entrada: z.object({ id: idSchema }), saida: vazioSchema },
  'wishlist:cotar': {
    entrada: z.object({ id: idSchema }),
    saida: z.object({ cotacao: cotacaoSchema, salva: cotacaoSalvaSchema.nullable() }),
  },
  // Histórico de cotações do item, da mais recente para a mais antiga (RF-09).
  'wishlist:historico': { entrada: z.object({ id: idSchema }), saida: z.array(cotacaoSalvaSchema) },
  // Comprado: status e parcelado gravados juntos (T-22).
  'wishlist:comprar': { entrada: compraSchema, saida: z.object({ item: itemWishlistSchema, parcelado: parceladoSchema }) },
  // Re-cota os itens desejados com cotação defasada, um por vez, só com o Ollama respondendo (T-25).
  'wishlist:recotar': { entrada: vazioSchema, saida: resultadoRecotacaoSchema },
  'config:obterAvisosDeCotacao': { entrada: vazioSchema, saida: avisosDeCotacaoSchema },
  'config:definirAvisosDeCotacao': { entrada: avisosDeCotacaoSchema, saida: avisosDeCotacaoSchema },
  'agente:status': { entrada: vazioSchema, saida: statusAgenteSchema },
  'agente:iniciar': {
    entrada: z.object({ wishlistId: idSchema }),
    saida: z.object({ conversaId: conversaIdSchema, passo: passoAgenteSchema }),
  },
  'agente:responder': {
    entrada: z.object({ conversaId: conversaIdSchema, resposta: respostaAgenteSchema }),
    saida: z.object({ passo: passoAgenteSchema }),
  },
  'config:definirChaveOllama': { entrada: z.object({ chave: chaveOllamaSchema.nullable() }), saida: vazioSchema },
} as const

export type Canais = typeof canais
export type NomeCanal = keyof Canais
export type Entrada<C extends NomeCanal> = z.input<Canais[C]['entrada']>
export type EntradaValidada<C extends NomeCanal> = z.output<Canais[C]['entrada']>
export type Saida<C extends NomeCanal> = z.output<Canais[C]['saida']>

export type Resultado<T> = { ok: true; dados: T } | { ok: false; erro: string }

export interface ApiSpend {
  invocar<C extends NomeCanal>(canal: C, entrada: Entrada<C>): Promise<Resultado<Saida<C>>>
  // Etapas da cotação do item em andamento (T-21); devolve a função que para de ouvir.
  aoProgresso(ouvinte: (etapa: EtapaDaCotacao) => void): () => void
}
