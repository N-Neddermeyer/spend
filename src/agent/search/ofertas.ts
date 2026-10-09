import { z } from 'zod'
import { precoDoTexto } from '../../core/cotacao/cotacao'
import type { FonteDeOfertas, Oferta } from '../../shared/schemas/cotacao'

// Erro previsto da busca, com mensagem em português para o usuário; os demais viram mensagem genérica.
export class ErroDeBusca extends Error {}

export interface ResultadoDaBusca {
  fonte: FonteDeOfertas
  ofertas: Oferta[]
}

// Linha que é só o preço de uma oferta: "R$ 2.659,05" ou "R$ 3.998,99 agora" (sem filtros como "Abaixo de R$ 2.500").
const LINHA_DE_PRECO = /^R\$\s*[\d.]+(,\d{2})?(\s+agora)?$/u
const SO_NUMEROS = /^[\d.,()\s·]+$/u
const LINHAS_ATE_A_LOJA = 3

// Texto renderizado do Google Shopping (document.body.innerText). Cada oferta vem como
// título, preço e loja, às vezes com parcela ou "Preço normal" entre o preço e a loja.
// Ler o texto, e não as classes CSS (geradas e trocadas pelo Google), é o que dura mais.
export function ofertasDoTextoGoogle(texto: string, urlDaBusca: string | null): Oferta[] {
  const linhas = texto
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .filter(Boolean)

  return linhas.flatMap((linha, posicao) => {
    if (!LINHA_DE_PRECO.test(linha)) return []
    const preco = precoDoTexto(linha)
    const titulo = linhas[posicao - 1]
    const loja = linhas
      .slice(posicao + 1, posicao + 1 + LINHAS_ATE_A_LOJA)
      .find((candidata) => !candidata.includes('R$') && !SO_NUMEROS.test(candidata))
    if (!preco || !titulo || !loja || titulo.includes('R$')) return []
    return [{ titulo, loja, preco, url: urlDaBusca }]
  })
}

const itemApifySchema = z.object({
  title: z.string().min(1),
  price: z.string(),
  source: z.string().min(1),
  link: z.url().nullish(),
})

// Itens do ator damilo/google-shopping-apify; itens fora do formato ou sem preço são ignorados.
export function ofertasDaApify(itens: unknown): Oferta[] {
  if (!Array.isArray(itens)) return []
  return itens.flatMap((item) => {
    const lido = itemApifySchema.safeParse(item)
    if (!lido.success) return []
    const preco = precoDoTexto(lido.data.price)
    if (!preco) return []
    return [{ titulo: lido.data.title, loja: lido.data.source, preco, url: lido.data.link ?? null }]
  })
}
