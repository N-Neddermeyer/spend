import { z } from 'zod'
import { precoDoTexto, termosDaBusca, termosEmComum } from '../../core/cotacao/cotacao'
import type { Oferta } from '../../shared/schemas/cotacao'

// Linha que é só o preço de uma oferta: "R$ 2.659,05" ou "R$ 3.998,99 agora" (sem filtros como "Abaixo de R$ 2.500").
const LINHA_DE_PRECO = /^R\$\s*[\d.]+(,\d{2})?(\s+agora)?$/u
// Título da loja no painel: a primeira linha depois do preço com cara de nome de produto
// (pula "Promoção" e o preço antigo; vem antes de "Em estoque on-line" e do frete).
const PALAVRAS_MINIMAS_NO_TITULO = 4

const linhasDe = (texto: string) =>
  texto
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .filter(Boolean)

// Link que leva ao Google (busca, Shopping, o redirecionamento /goto ou rastreio de anúncio), e não à página da loja.
const DOMINIOS_DO_GOOGLE = /(^|\.)(google\.(com|co)(\.[a-z]{2})?|googleadservices\.com|doubleclick\.net)$/

export function eLinkDoGoogle(url: string): boolean {
  try {
    return DOMINIOS_DO_GOOGLE.test(new URL(url).hostname)
  } catch {
    return false
  }
}

const cardLidoSchema = z.object({
  // Texto do card na grade de resultados (título, preço e loja mais barata).
  texto: z.string(),
  // Ofertas do painel que abre ao clicar no card: uma por loja, com o link /goto do Google.
  links: z.array(z.object({ texto: z.string(), href: z.url() })),
})

// Título do card: a linha antes do primeiro preço (a de cima pode ser um selo, como "PROMOÇÃO").
function tituloDoCard(texto: string): string | undefined {
  const linhas = linhasDe(texto)
  const preco = linhas.findIndex((linha) => LINHA_DE_PRECO.test(linha))
  return preco > 0 ? linhas[preco - 1] : undefined
}

// Posições dos cards a abrir: sem repetidos (o mesmo card aparece em mais de um carrossel), os
// com mais termos da busca no título primeiro e, no empate, a ordem da página.
export function cardsParaAbrir(textos: unknown, busca: string, maximo: number): number[] {
  const lidos = z.array(z.string()).safeParse(textos)
  if (!lidos.success) return []
  const termos = termosDaBusca(busca)
  const primeiraPosicao = new Map<string, number>()
  lidos.data.forEach((texto, posicao) => {
    const chave = linhasDe(texto).join(' ')
    if (!primeiraPosicao.has(chave)) primeiraPosicao.set(chave, posicao)
  })
  return [...primeiraPosicao]
    .map(([texto, posicao]) => ({ posicao, termos: termosEmComum(tituloDoCard(lidos.data[posicao] ?? '') ?? texto, termos) }))
    .sort((a, b) => b.termos - a.termos || a.posicao - b.posicao)
    .slice(0, maximo)
    .map(({ posicao }) => posicao)
}

// Uma oferta do painel: [selo, como "Melhor preço"] loja, preço, parcelas, título da loja, estoque e frete.
function ofertaDoPainel(texto: string, href: string, titulo: string | undefined): Oferta[] {
  const linhas = linhasDe(texto)
  const posicao = linhas.findIndex((linha) => LINHA_DE_PRECO.test(linha))
  const preco = posicao > 0 ? precoDoTexto(linhas[posicao] ?? '') : null
  const loja = linhas[posicao - 1]
  const tituloDaLoja = linhas
    .slice(posicao + 1)
    .find((linha) => !linha.includes('R$') && linha.split(/\s+/).length >= PALAVRAS_MINIMAS_NO_TITULO)
  const tituloFinal = tituloDaLoja ?? titulo
  if (!preco || !loja || !tituloFinal || loja.includes('R$')) return []
  return [{ titulo: tituloFinal, loja, preco, url: href }]
}

// Cards orgânicos do Google Shopping lidos na janela oculta (os patrocinados já ficam de fora).
// Cada card vira as ofertas do painel dele, cada uma com o link /goto da loja.
export function ofertasDosPaineisGoogle(lidos: unknown): Oferta[] {
  const cards = z.array(cardLidoSchema).safeParse(lidos)
  if (!cards.success) return []
  return cards.data.flatMap(({ texto, links }) => {
    const titulo = tituloDoCard(texto)
    return links.filter(({ href }) => eLinkDoGoogle(href)).flatMap((link) => ofertaDoPainel(link.texto, link.href, titulo))
  })
}

const itemApifySchema = z.object({
  title: z.string().min(1),
  price: z.string(),
  source: z.string().trim().min(1),
  link: z.url().nullish(),
})

// Itens do ator damilo/google-shopping-apify; itens fora do formato ou sem preço são ignorados.
// O ator só devolve o link do Google Shopping, que não leva à loja: a oferta fica sem link.
export function ofertasDaApify(itens: unknown): Oferta[] {
  if (!Array.isArray(itens)) return []
  return itens.flatMap((item) => {
    const lido = itemApifySchema.safeParse(item)
    if (!lido.success) return []
    const preco = precoDoTexto(lido.data.price)
    if (!preco) return []
    const link = lido.data.link ?? null
    return [{ titulo: lido.data.title, loja: lido.data.source, preco, url: link && !eLinkDoGoogle(link) ? link : null }]
  })
}
