import { describe, expect, it } from 'vitest'
import { limitarAoGrafico, paraFracao, paraPixels, SEM_DESLOCAMENTO } from './posicao-sankey'

const AREA = { largura: 800, altura: 400 }

describe('paraPixels e paraFracao', () => {
  it('ida e volta na mesma área', () => {
    expect(paraPixels({ dx: 0.25, dy: -0.5 }, AREA)).toEqual({ dx: 200, dy: -200 })
    expect(paraFracao({ dx: 200, dy: -200 }, AREA)).toEqual({ dx: 0.25, dy: -0.5 })
  })

  it('a mesma fração acompanha outro tamanho de janela', () => {
    expect(paraPixels({ dx: 0.25, dy: -0.5 }, { largura: 400, altura: 300 })).toEqual({ dx: 100, dy: -150 })
  })

  it('sem deslocamento gravado: zero', () => {
    expect(paraPixels(undefined, AREA)).toBe(SEM_DESLOCAMENTO)
  })

  it('arredonda para 4 casas e limita a ±1', () => {
    expect(paraFracao({ dx: 1, dy: 0 }, { largura: 3, altura: 1 })).toEqual({ dx: 0.3333, dy: 0 })
    expect(paraFracao({ dx: 5000, dy: -5000 }, AREA)).toEqual({ dx: 1, dy: -1 })
  })

  it('rejeita área vazia', () => {
    expect(() => paraPixels({ dx: 0, dy: 0 }, { largura: 0, altura: 400 })).toThrow()
    expect(() => paraFracao({ dx: 0, dy: 0 }, { largura: 800, altura: Number.NaN })).toThrow()
  })
})

describe('limitarAoGrafico', () => {
  const limites = { x: 8, y: 16, largura: 672, altura: 248 }
  const no = { x: 100, y: 100, largura: 12, altura: 40 }

  it('dentro da área: não muda', () => {
    expect(limitarAoGrafico(no, { dx: 50, dy: -20 }, limites)).toEqual({ dx: 50, dy: -20 })
  })

  it('para nas bordas (inclusive exatamente nelas)', () => {
    expect(limitarAoGrafico(no, { dx: -500, dy: -500 }, limites)).toEqual({ dx: -92, dy: -84 })
    // Direita: 8 + 672 − 12 = 668 → dx 568; embaixo: 16 + 248 − 40 = 224 → dy 124.
    expect(limitarAoGrafico(no, { dx: 5000, dy: 5000 }, limites)).toEqual({ dx: 568, dy: 124 })
    expect(limitarAoGrafico(no, { dx: 568, dy: 124 }, limites)).toEqual({ dx: 568, dy: 124 })
  })

  it('nó maior que a área: fica no início', () => {
    expect(limitarAoGrafico({ ...no, altura: 400 }, { dx: 0, dy: 30 }, limites).dy).toBe(-84)
  })
})
