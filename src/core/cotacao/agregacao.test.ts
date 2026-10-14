import { describe, expect, it } from 'vitest'
import type { Oferta } from '../../shared/schemas/cotacao'
import { agregar, mediana, quartisEmDobro, separarForaDaCurva } from './agregacao'

const oferta = (preco: number, loja = `Loja ${preco}`): Oferta => ({ titulo: 'Geladeira Brastemp 400L', loja, preco, url: null })
const precos = (ofertas: Oferta[]) => ofertas.map(({ preco }) => preco)

describe('mediana', () => {
  it('quantidade ímpar: o do meio, sem depender da ordem', () => {
    expect(mediana([300, 100, 200])).toBe(200)
    expect(mediana([500])).toBe(500)
  })

  it('quantidade par: média dos dois do meio, arredondada meio para cima', () => {
    expect(mediana([100, 400, 200, 300])).toBe(250)
    expect(mediana([100, 201])).toBe(151) // 150,5
  })

  it('lista vazia não tem mediana', () => {
    expect(mediana([])).toBeNull()
  })
})

describe('quartisEmDobro', () => {
  it('par: medianas de cada metade, em dobro', () => {
    expect(quartisEmDobro([400, 100, 300, 200, 600, 500])).toEqual({ q1: 400, q3: 1000 })
  })

  it('ímpar: o do meio fica fora das duas metades; meio centavo não se perde', () => {
    expect(quartisEmDobro([100, 200, 300, 400, 500])).toEqual({ q1: 300, q3: 900 })
    expect(quartisEmDobro([100, 101, 300, 400, 401])).toEqual({ q1: 201, q3: 801 })
  })

  it(`com menos de 4 preços não há quartis`, () => {
    expect(quartisEmDobro([100, 200, 300])).toBeNull()
  })
})

describe('separarForaDaCurva', () => {
  it('descarta o barato demais e o caro demais (regra de Tukey, 1,5 × IQR)', () => {
    const normais = [330000, 335000, 340000, 345000, 350000, 360000].map((preco) => oferta(preco))
    const { dentro, fora } = separarForaDaCurva([oferta(9990), ...normais, oferta(1299000)])
    expect(precos(dentro)).toEqual(precos(normais))
    expect(precos(fora)).toEqual([9990, 1299000])
  })

  it('limite com meio centavo: Q1 = 200,5, Q3 = 450,5, IQR = 250, limite de cima 825,5', () => {
    // Oito preços: metades [100, 101, 300, 301] e [400, 401, 500, último]. Arredondando os
    // quartis antes (201 e 451), 826 ficaria dentro.
    const com = (ultimo: number) => [100, 101, 300, 301, 400, 401, 500, ultimo].map((preco) => oferta(preco))
    expect(quartisEmDobro(precos(com(825)))).toEqual({ q1: 401, q3: 901 })
    expect(separarForaDaCurva(com(825)).fora).toEqual([])
    expect(precos(separarForaDaCurva(com(826)).fora)).toEqual([826])
  })

  it('o limite exato ainda vale (Q3 + 1,5 × IQR)', () => {
    // q1 = 200, q3 = 500, IQR = 300: limite de cima 950.
    const com = (ultimo: number) => [100, 200, 300, 350, 400, 500, ultimo].map((preco) => oferta(preco))
    const { dentro, fora } = separarForaDaCurva(com(950))
    expect(fora).toEqual([])
    expect(dentro).toHaveLength(7)
    expect(precos(separarForaDaCurva(com(951)).fora)).toEqual([951])
  })

  it('com poucas ofertas não descarta nada', () => {
    const tres = [oferta(100), oferta(100000), oferta(100100)]
    expect(separarForaDaCurva(tres)).toEqual({ dentro: tres, fora: [] })
  })

  it('preços todos iguais: nenhum fora da curva', () => {
    expect(separarForaDaCurva([1, 2, 3, 4].map(() => oferta(250000))).fora).toEqual([])
  })
})

describe('agregar', () => {
  it('calcula mínimo, média, mediana e máximo só com as que sobraram, em ordem de preço', () => {
    const agregado = agregar([oferta(360000), oferta(330000), oferta(9990), oferta(340000), oferta(350000), oferta(335000), oferta(345000)])
    expect(agregado).toMatchObject({ minimo: 330000, mediana: 342500, maximo: 360000, baixaConfianca: false })
    expect(agregado?.media).toBe(343333) // 2.060.000 / 6 = 343.333,33
    expect(precos(agregado?.ofertas ?? [])).toEqual([330000, 335000, 340000, 345000, 350000, 360000])
    expect(precos(agregado?.foraDaCurva ?? [])).toEqual([9990])
  })

  it('menos de 3 preços: calcula, mas marca baixa confiança', () => {
    expect(agregar([oferta(250000), oferta(260001)])).toMatchObject({
      minimo: 250000,
      media: 255001, // 255.000,5 arredondado para cima
      mediana: 255001,
      maximo: 260001,
      baixaConfianca: true,
    })
    expect(agregar([oferta(250000), oferta(260000), oferta(270000)])?.baixaConfianca).toBe(false)
  })

  it('sem ofertas não há cotação', () => {
    expect(agregar([])).toBeNull()
  })
})
