import type { Oferta } from '../../shared/schemas/cotacao'
import { eLinkDoGoogle } from './ofertas'

type Buscar = typeof fetch

const TEMPO_LIMITE_MS = 5_000
// Poucas de cada vez, para o Google não tomar as ~30 resoluções por excesso de requisições.
const SIMULTANEAS = 5

// O /goto do Google responde 302 com a página do produto na loja; o link salvo é esse destino.
async function linkDireto(url: string, buscar: Buscar): Promise<string | null> {
  if (!eLinkDoGoogle(url)) return url
  try {
    const resposta = await buscar(url, { redirect: 'manual', signal: AbortSignal.timeout(TEMPO_LIMITE_MS) })
    const destino = resposta.headers.get('location')
    if (!destino) return null
    const { protocol } = new URL(destino)
    return protocol === 'https:' && !eLinkDoGoogle(destino) ? destino : null
  } catch {
    return null
  }
}

// Troca cada link do Google pela página da loja; sem destino válido, a oferta fica sem link
// (nunca aponta para o Google Shopping). Links repetidos são resolvidos uma vez só.
export async function comLinksDiretos(ofertas: Oferta[], buscar: Buscar = fetch): Promise<Oferta[]> {
  const pendentes = [...new Set(ofertas.flatMap(({ url }) => (url ? [url] : [])))]
  const destinos = new Map<string, string | null>()
  async function resolverFila(): Promise<void> {
    for (let url = pendentes.shift(); url !== undefined; url = pendentes.shift()) destinos.set(url, await linkDireto(url, buscar))
  }
  await Promise.all(Array.from({ length: SIMULTANEAS }, resolverFila))
  return ofertas.map((oferta) => ({ ...oferta, url: oferta.url ? (destinos.get(oferta.url) ?? null) : null }))
}
