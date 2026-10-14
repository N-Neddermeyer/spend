import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resumirCotacao } from '../../core/cotacao/cotacao'
import { ofertasDaApify, ofertasDoTextoGoogle } from './ofertas'

const fixture = (nome: string) => readFileSync(join(__dirname, 'fixtures', nome), 'utf8')
const URL_BUSCA = 'https://www.google.com.br/search?q=geladeira&udm=28'

describe('ofertasDoTextoGoogle (texto real gravado em 2026-10-08)', () => {
  const ofertas = ofertasDoTextoGoogle(fixture('google-shopping-geladeira-frost-free-400-litros.txt'), URL_BUSCA)

  it('lê título, preço em centavos e loja de cada oferta', () => {
    expect(ofertas.length).toBeGreaterThan(80)
    expect(ofertas[0]).toEqual({
      titulo: 'Geladeira/Refrigerador Electrolux Frost Free Duplex Branca 400L IF44, Branco, 220V',
      loja: 'Magalu',
      preco: 265905,
      url: URL_BUSCA,
    })
  })

  it('pula a parcela e o "Custava" para achar a loja', () => {
    expect(ofertas).toContainEqual(expect.objectContaining({ titulo: 'Geladeira/Refrigerador Midea Side By Side', preco: 399899, loja: 'Amazon.com.br - Seller' }))
    expect(ofertas).toContainEqual(expect.objectContaining({ preco: 249900, loja: 'Mercado Livre' }))
  })

  it('não toma filtros, parcelas ou avaliações por loja ou título', () => {
    for (const { titulo, loja } of ofertas) {
      expect(titulo).not.toMatch(/R\$|^Abaixo de/)
      expect(loja).not.toMatch(/R\$|^[\d,()\s·]+$/)
    }
  })

  it('com o filtro do core, sobra só o que tem todos os termos', () => {
    const resumo = resumirCotacao(ofertas, 'geladeira frost free 400 litros')
    expect(resumo.ofertas.length).toBeGreaterThanOrEqual(3)
    expect(resumo.ofertas.length).toBeLessThan(resumo.encontradas)
    for (const { titulo } of resumo.ofertas) expect(titulo).toMatch(/400\s?l/i)
    expect(resumo.maisBarata?.preco).toBe(Math.min(...resumo.ofertas.map(({ preco }) => preco)))
  })

  it('texto sem ofertas devolve lista vazia', () => {
    expect(ofertasDoTextoGoogle('Nossos sistemas detectaram tráfego incomum', null)).toEqual([])
    expect(ofertasDoTextoGoogle('R$ 10,00\nLoja', null)).toEqual([])
  })
})

describe('ofertasDaApify (resposta real gravada em 2026-10-07)', () => {
  it('converte os itens do ator em ofertas', () => {
    const ofertas = ofertasDaApify(JSON.parse(fixture('shopping-brastemp-brm54jb.json')))
    expect(ofertas).toHaveLength(5)
    expect(ofertas[0]).toMatchObject({ loja: 'Amazon.com.br - Seller', preco: 309770 })
    expect(ofertas[0]?.url).toMatch(/^https:\/\/www\.google\.com/)
  })

  it('ignora itens fora do formato ou sem preço', () => {
    expect(ofertasDaApify({ erro: 'x' })).toEqual([])
    expect(ofertasDaApify([{ title: 'Sem preço', price: 'Indisponível', source: 'Loja' }, { title: 'x' }])).toEqual([])
    // Preço sem fonte (loja em branco) não vale (T-20).
    expect(ofertasDaApify([{ title: 'Geladeira', price: 'R$ 3.499,00', source: '   ' }])).toEqual([])
  })
})
