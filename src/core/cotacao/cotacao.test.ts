import { describe, expect, it } from 'vitest'
import type { Oferta } from '../../shared/schemas/cotacao'
import { bateComBusca, precoDoTexto, resumirCotacao, termosDaBusca } from './cotacao'

const NBSP = ' '
const oferta = (titulo: string, preco: number, loja = 'Loja'): Oferta => ({ titulo, loja, preco, url: null })

describe('precoDoTexto', () => {
  it('lê o formato do Google com espaço não separável e sufixo', () => {
    expect(precoDoTexto(`R$${NBSP}2.659,05`)).toBe(265905)
    expect(precoDoTexto(`R$${NBSP}3.998,99 agora`)).toBe(399899)
  })

  it('aceita preço sem milhar, sem centavos e com um dígito de centavo', () => {
    expect(precoDoTexto('R$ 2399,00')).toBe(239900)
    expect(precoDoTexto('Custava R$ 3.499')).toBe(349900)
    expect(precoDoTexto('R$ 89,9')).toBe(8990)
  })

  it('pega o primeiro preço da linha', () => {
    expect(precoDoTexto('R$ 350,78/mês x 12')).toBe(35078)
  })

  it('devolve null sem preço, com preço zero ou acima do teto do app', () => {
    expect(precoDoTexto('Magalu')).toBeNull()
    expect(precoDoTexto('R$ 0,00')).toBeNull()
    expect(precoDoTexto('R$ 10.000.000,00')).toBe(1_000_000_000)
    expect(precoDoTexto('R$ 10.000.000,01')).toBeNull()
    expect(precoDoTexto('')).toBeNull()
  })
})

describe('termosDaBusca e bateComBusca', () => {
  it('ignora acentos, maiúsculas e palavras de ligação', () => {
    expect(termosDaBusca('Geladeira de Frost Free com Gelo')).toEqual(['geladeira', 'frost', 'free', 'gelo'])
    expect(bateComBusca('GELADEIRA Frost-Free Gelo Rápido', termosDaBusca('geladeira frost free gelo rapido'))).toBe(true)
  })

  it('trata "400L", "400 L" e "400 litros" como iguais', () => {
    const termos = termosDaBusca('geladeira 400 litros')
    expect(termos).toEqual(['geladeira', '400', 'l'])
    expect(bateComBusca('Geladeira Electrolux Frost Free 400L IF44', termos)).toBe(true)
    expect(bateComBusca('Geladeira Brastemp 400 Litros BRM54JB', termos)).toBe(true)
    expect(bateComBusca('Geladeira Consul 412 Litros', termos)).toBe(false)
  })

  it('número exige igualdade e código de modelo aceita sufixo', () => {
    expect(bateComBusca('iPhone 150 Pro', termosDaBusca('iphone 15'))).toBe(false)
    expect(bateComBusca('Apple iPhone 15 (128 GB)', termosDaBusca('iphone 15 128gb'))).toBe(true)
    expect(bateComBusca('Brastemp BRM54JBANA 220V', termosDaBusca('Brastemp BRM54JB'))).toBe(true)
    expect(bateComBusca('Brastemp BRM52MB 220V', termosDaBusca('Brastemp BRM54JB'))).toBe(false)
  })

  it('busca vazia ou só com palavras de ligação não aceita nada', () => {
    expect(bateComBusca('Geladeira', termosDaBusca('de com para'))).toBe(false)
  })
})

describe('resumirCotacao', () => {
  it('calcula a média das que batem e aponta a mais barata', () => {
    const resumo = resumirCotacao(
      [
        oferta('Geladeira Brastemp BRM54JB Branca', 340000, 'belmicro'),
        oferta('Geladeira Brastemp BRM54JB Inox', 309770, 'Amazon'),
        oferta('Geladeira Brastemp BRM52MB', 250000, 'Magalu'),
        oferta('Geladeira Brastemp BRM54JBANA', 404333, 'Casas Bahia'),
      ],
      'brastemp brm54jb',
    )
    expect(resumo.encontradas).toBe(4)
    expect(resumo.ofertas.map(({ loja }) => loja)).toEqual(['Amazon', 'belmicro', 'Casas Bahia'])
    expect(resumo.media).toBe(351368) // (309770 + 340000 + 404333) / 3 = 351367,67
    expect(resumo.maisBarata).toMatchObject({ loja: 'Amazon', preco: 309770 })
    expect(resumo.mediana).toBe(340000)
    expect(resumo.maximo).toBe(404333)
    expect(resumo.baixaConfianca).toBe(false)
  })

  it('tira do cálculo o preço fora da curva (IQR) das que batem', () => {
    const resumo = resumirCotacao(
      [
        oferta('Geladeira Brastemp BRM54JB', 330000, 'A'),
        oferta('Geladeira Brastemp BRM54JB', 335000, 'B'),
        oferta('Geladeira Brastemp BRM54JB', 340000, 'C'),
        oferta('Geladeira Brastemp BRM54JB', 345000, 'D'),
        oferta('Geladeira Brastemp BRM54JB', 350000, 'F'),
        oferta('Geladeira Brastemp BRM54JB', 360000, 'G'),
        oferta('Geladeira Brastemp BRM54JB gaveta de legumes', 9990, 'E'),
      ],
      'brastemp brm54jb',
    )
    expect(resumo.foraDaCurva.map(({ loja }) => loja)).toEqual(['E'])
    expect(resumo.maisBarata).toMatchObject({ loja: 'A' })
    expect(resumo.media).toBe(343333) // 2.060.000 / 6 = 343.333,33
  })

  it('com menos de 3 preços a cotação fica com baixa confiança', () => {
    expect(resumirCotacao([oferta('Geladeira 400L', 250000)], 'geladeira 400 litros')).toMatchObject({ media: 250000, baixaConfianca: true })
  })

  it('conta repetidas uma vez só', () => {
    const repetida = oferta('Geladeira 400L', 250000, 'Magalu')
    const resumo = resumirCotacao([repetida, { ...repetida, titulo: 'GELADEIRA 400 L' }, repetida], 'geladeira 400 litros')
    expect(resumo.encontradas).toBe(1)
    expect(resumo.media).toBe(250000)
  })

  it('sem nenhuma oferta compatível não inventa média', () => {
    expect(resumirCotacao([oferta('Fogão 4 bocas', 100000)], 'geladeira')).toEqual({
      encontradas: 1,
      ofertas: [],
      media: null,
      mediana: null,
      maximo: null,
      maisBarata: null,
      foraDaCurva: [],
      baixaConfianca: true,
    })
    expect(resumirCotacao([], 'geladeira')).toMatchObject({ encontradas: 0, ofertas: [], media: null, mediana: null })
  })
})
