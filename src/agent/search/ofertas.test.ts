import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { cardsParaAbrir, eLinkDoGoogle, ofertasDaApify, ofertasDosPaineisGoogle } from './ofertas'

const fixture = (nome: string) => readFileSync(join(__dirname, 'fixtures', nome), 'utf8')
const paineis = () => JSON.parse(fixture('google-shopping-paineis-geladeira-brastemp-375.json')) as unknown

describe('ofertasDosPaineisGoogle (cards e painéis reais gravados em 2026-10-22)', () => {
  const ofertas = ofertasDosPaineisGoogle(paineis())

  it('cada loja do painel vira uma oferta com o título dela e o link /goto', () => {
    expect(ofertas).toHaveLength(32)
    expect(ofertas[0]).toEqual({
      titulo: 'Refrigerador 375L 2 Portas Frost Free 220 Volts, Branco, Brastemp',
      loja: 'Amazon.com.br - Seller',
      preco: 252383,
      url: expect.stringMatching(/^https:\/\/www\.google\.com\.br\/goto\?url=/) as unknown,
    })
  })

  it('pula selos ("Por perto"), "Promoção" e o preço antigo', () => {
    expect(ofertas).toContainEqual(expect.objectContaining({ loja: 'MovLar - Loja física', preco: 323910 }))
    expect(ofertas).toContainEqual(
      expect.objectContaining({ loja: 'Fast Shop', preco: 292228, titulo: expect.stringMatching(/^Refrigerador Brastemp Frost Free 375 Litros/) as unknown }),
    )
    for (const { titulo, loja } of ofertas) {
      expect(titulo).not.toMatch(/R\$|^Em estoque|^Promoção$/)
      expect(loja).not.toMatch(/R\$|^Por perto$|^Melhor preço$|^Favorito/)
    }
  })

  it('sem título da loja, usa o título do card', () => {
    const [oferta] = ofertasDosPaineisGoogle([
      {
        texto: 'PROMOÇÃO\nGeladeira Brastemp 375L\nR$ 2.500,00',
        links: [{ texto: 'Loja X\nR$ 2.450,00\nEm estoque', href: 'https://www.google.com.br/goto?url=abc' }],
      },
    ])
    expect(oferta).toEqual({ titulo: 'Geladeira Brastemp 375L', loja: 'Loja X', preco: 245000, url: 'https://www.google.com.br/goto?url=abc' })
  })

  it('ignora o que não veio do painel do Google ou está fora do formato', () => {
    const fora = [{ texto: 'Geladeira\nR$ 10,00', links: [{ texto: 'Loja\nR$ 10,00\nGeladeira com quatro palavras', href: 'https://site-estranho.com/x' }] }]
    expect(ofertasDosPaineisGoogle(fora)).toEqual([])
    expect(ofertasDosPaineisGoogle({ erro: 'x' })).toEqual([])
    expect(ofertasDosPaineisGoogle([{ texto: 'Card sem painel', links: [] }])).toEqual([])
  })
})

describe('cardsParaAbrir', () => {
  const BUSCA = 'geladeira brastemp frost free 375 litros'
  // Como na sessão do app em 2026-10-22: carrossel com outros produtos antes da grade da busca.
  const cards = [
    'Geladeira BRO85ME Frost Free French Door Brastemp\nR$ 8.540,91 agora\nMegaMamute',
    'Geladeira Brastemp French Door 3 Portas Inox\nR$ 6.072,24 agora\nBrastemp - Loja Oficial',
    'PROMOÇÃO\nGeladeira Brastemp Frost Free Duplex 375 Litros\nR$ 2.922,28\nFast Shop',
    'Geladeira Brastemp French Door 3 Portas Inox\nR$ 6.072,24 agora\nBrastemp - Loja Oficial',
    'Geladeira Duplex Brastemp 375 Litros Frost Free Branco BRM44\nR$ 2.850,39\nCasas Bahia',
  ]

  it('abre primeiro os cards com mais termos da busca, sem repetir', () => {
    expect(cardsParaAbrir(cards, BUSCA, 12)).toEqual([2, 4, 0, 1])
  })

  it('respeita o máximo e, no empate, a ordem da página', () => {
    expect(cardsParaAbrir(cards, BUSCA, 2)).toEqual([2, 4])
    expect(cardsParaAbrir(['Fogão\nR$ 1,00\nA', 'Micro-ondas\nR$ 2,00\nB'], BUSCA, 12)).toEqual([0, 1])
  })

  it('resposta fora do formato não abre nada', () => {
    expect(cardsParaAbrir({ erro: 'x' }, BUSCA, 12)).toEqual([])
    expect(cardsParaAbrir([1, 2], BUSCA, 12)).toEqual([])
  })
})

describe('eLinkDoGoogle', () => {
  it('separa os links do Google dos da loja', () => {
    expect(eLinkDoGoogle('https://www.google.com.br/goto?url=x')).toBe(true)
    expect(eLinkDoGoogle('https://www.google.com/search?ibp=oshop&q=x')).toBe(true)
    expect(eLinkDoGoogle('https://www.googleadservices.com/pagead/aclk?x')).toBe(true)
    expect(eLinkDoGoogle('https://ad.doubleclick.net/x')).toBe(true)
    expect(eLinkDoGoogle('https://www.amazon.com.br/dp/B07FXZ8TR6')).toBe(false)
    expect(eLinkDoGoogle('https://google.com.br.golpe.com/x')).toBe(false)
    expect(eLinkDoGoogle('não é url')).toBe(false)
  })
})

describe('ofertasDaApify (resposta real gravada em 2026-10-07)', () => {
  it('converte os itens do ator em ofertas', () => {
    const ofertas = ofertasDaApify(JSON.parse(fixture('shopping-brastemp-brm54jb.json')))
    expect(ofertas).toHaveLength(5)
    expect(ofertas[0]).toMatchObject({ loja: 'Amazon.com.br - Seller', preco: 309770 })
    // O ator só traz o link do Google Shopping, que não leva à loja.
    expect(ofertas.every(({ url }) => url === null)).toBe(true)
  })

  it('mantém o link quando ele já é da loja', () => {
    const [oferta] = ofertasDaApify([{ title: 'Geladeira', price: 'R$ 3.499,00', source: 'Magalu', link: 'https://www.magazineluiza.com.br/p/123' }])
    expect(oferta?.url).toBe('https://www.magazineluiza.com.br/p/123')
  })

  it('ignora itens fora do formato ou sem preço', () => {
    expect(ofertasDaApify({ erro: 'x' })).toEqual([])
    expect(ofertasDaApify([{ title: 'Sem preço', price: 'Indisponível', source: 'Loja' }, { title: 'x' }])).toEqual([])
    // Preço sem fonte (loja em branco) não vale (T-20).
    expect(ofertasDaApify([{ title: 'Geladeira', price: 'R$ 3.499,00', source: '   ' }])).toEqual([])
  })
})
