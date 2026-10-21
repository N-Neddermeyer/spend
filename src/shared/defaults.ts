import { z } from 'zod'
import { dependentesSchema } from './schemas/renda'
import { personalizacaoDashboardSchema } from './schemas/dashboard'
import { cdiAnualSchema, limiteParcelasSchema, percentualDoCdiSchema } from './schemas/simulacao'
import { temaSchema } from './schemas/tema'
import { diasParaRecotarSchema, quedaMinimaSchema } from './schemas/wishlist'

// Cada configuração: chave na tabela `config`, schema do valor e padrão quando não há linha.
export const CONFIGURACOES = {
  dependentesIrrf: { chave: 'dependentes_irrf', schema: dependentesSchema, padrao: 0 },
  // Cifrado pelo safeStorage do sistema (DPAPI no Windows), em base64; nunca o token em texto.
  tokenApifyCifrado: { chave: 'apify_token_cifrado', schema: z.string().min(1).nullable(), padrao: null },
  chaveOllamaCifrada: { chave: 'ollama_chave_cifrada', schema: z.string().min(1).nullable(), padrao: null },
  // D35: Ollama Cloud com gpt-oss:20b. A URL aceita um Ollama local (http://localhost:11434) sem mudar código.
  ollamaUrl: { chave: 'ollama_url', schema: z.url(), padrao: 'https://ollama.com' },
  ollamaModelo: { chave: 'ollama_modelo', schema: z.string().min(1), padrao: 'gpt-oss:20b' },
  // T-24, em pontos-base. Sem CDI não há comparação à vista × parcelado; sem limite, sem alerta.
  cdiAnual: { chave: 'cdi_anual', schema: cdiAnualSchema.nullable(), padrao: null },
  percentualDoCdi: { chave: 'percentual_do_cdi', schema: percentualDoCdiSchema, padrao: 10_000 },
  limiteParcelas: { chave: 'limite_parcelas', schema: limiteParcelasSchema.nullable(), padrao: null },
  // T-25 (D44): aviso de cotação defasada a partir de 20 dias e de queda da mediana acima de 10%.
  diasParaRecotar: { chave: 'dias_para_recotar', schema: diasParaRecotarSchema, padrao: 20 },
  quedaMinima: { chave: 'queda_minima', schema: quedaMinimaSchema, padrao: 1000 },
  // T-26 (D45): tema escolhido em Configurações e gráficos do Dashboard editados pela engrenagem.
  tema: { chave: 'tema', schema: temaSchema, padrao: 'padrao' },
  personalizacaoDashboard: {
    chave: 'personalizacao_dashboard',
    schema: personalizacaoDashboardSchema,
    padrao: { coresSankey: {}, posicoesSankey: {}, coresProjecao: {} },
  },
} as const satisfies Record<string, { chave: string; schema: z.ZodType; padrao: unknown }>

export type NomeConfiguracao = keyof typeof CONFIGURACOES
export type ValorConfiguracao<N extends NomeConfiguracao> = z.infer<(typeof CONFIGURACOES)[N]['schema']>
