import { describe, expect, it } from 'vitest'
import { contraste, formatarRazao, luminancia } from './contraste'

describe('contraste', () => {
  it('extremos: preto × branco = 21, mesma cor = 1, ordem não importa', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(contraste('#ffffff', '#000000')).toBeCloseTo(21, 5)
    expect(contraste('#376166', '#376166')).toBe(1)
  })

  it('confere com o comentário de tokens.css (texto sobre fundo 13.1)', () => {
    expect(contraste('#e8f0f0', '#17292b')).toBeCloseTo(13.1, 1)
  })

  it('aceita maiúsculas e rejeita cor fora de #rrggbb', () => {
    expect(luminancia('#FFFFFF')).toBe(1)
    expect(() => luminancia('#fff')).toThrow()
    expect(() => contraste('azul', '#000000')).toThrow()
  })
})

describe('formatarRazao', () => {
  it('uma casa para baixo, com vírgula', () => {
    expect(formatarRazao(2.999)).toBe('2,9:1')
    expect(formatarRazao(3)).toBe('3,0:1')
    expect(formatarRazao(21)).toBe('21,0:1')
  })
})
