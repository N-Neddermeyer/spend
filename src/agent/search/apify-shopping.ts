import { z } from 'zod'
import { ofertasDaApify } from './ofertas'
import { ErroDeBusca, type SearchProvider } from './search-provider'

const ATOR = 'damilo~google-shopping-apify'
const API = 'https://api.apify.com/v2'
// O ator cobra US$ 0,0035 por item; o teto em dólar é o que limita a quantidade (D4).
// Contas em décimos de milésimo de dólar (inteiros), como o app faz com centavos.
const PRECO_POR_ITEM_DECIMOS_DE_MILESIMO = 35
export const ITENS_POR_COTACAO = 6
const TETO_USD = `0.${String(PRECO_POR_ITEM_DECIMOS_DE_MILESIMO * ITENS_POR_COTACAO).padStart(4, '0')}`
const ESPERA_SEGUNDOS = 60
const TEMPO_LIMITE_MS = 90_000

const execucaoSchema = z.object({
  data: z.object({ status: z.string(), defaultDatasetId: z.string() }),
})

export class FalhaNaApify extends ErroDeBusca {}

type Buscar = typeof fetch

async function requisitar(buscar: Buscar, url: string, opcoes: RequestInit, etapa: string): Promise<unknown> {
  let resposta: Response
  try {
    resposta = await buscar(url, { ...opcoes, signal: AbortSignal.timeout(TEMPO_LIMITE_MS) })
  } catch (erro) {
    const estourou = erro instanceof Error && erro.name === 'TimeoutError'
    throw new FalhaNaApify(estourou ? 'A Apify não respondeu a tempo.' : 'Não foi possível falar com a Apify. Verifique a internet.')
  }
  if (resposta.status === 401 || resposta.status === 403) throw new FalhaNaApify('Token da Apify recusado. Confira em Configurações.')
  if (!resposta.ok) throw new FalhaNaApify(`A Apify respondeu ${resposta.status} ao ${etapa}.`)
  try {
    return await resposta.json()
  } catch {
    throw new FalhaNaApify(`Resposta inesperada da Apify ao ${etapa}.`)
  }
}

async function buscarNaApify(termo: string, token: string, buscar: Buscar = fetch) {
  const cabecalhos = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  const entrada = { query: termo, country: 'br', language: 'pt', num: '10', max_pages: 1, date_range: 'anytime' }

  const lida = execucaoSchema.safeParse(
    await requisitar(
      buscar,
      `${API}/acts/${ATOR}/runs?waitForFinish=${ESPERA_SEGUNDOS}&maxTotalChargeUsd=${TETO_USD}`,
      { method: 'POST', headers: cabecalhos, body: JSON.stringify(entrada) },
      'iniciar a busca',
    ),
  )
  if (!lida.success) throw new FalhaNaApify('Resposta inesperada da Apify ao iniciar a busca.')
  const execucao = lida.data.data
  if (execucao.status !== 'SUCCEEDED') throw new FalhaNaApify(`A busca na Apify terminou como ${execucao.status}.`)

  const itens = await requisitar(buscar, `${API}/datasets/${execucao.defaultDatasetId}/items`, { headers: cabecalhos }, 'ler os resultados')
  return ofertasDaApify(itens)
}

// Reserva (D4): só existe com token configurado.
export function criarApifyShopping(token: string, buscar: Buscar = fetch): SearchProvider {
  return { fonte: 'apify', buscar: (termo) => buscarNaApify(termo, token, buscar) }
}
