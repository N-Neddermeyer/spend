import { describe, expect, it } from 'vitest'
import { chaveDeNome, compararNomes } from './texto'

describe('chaveDeNome', () => {
  it('ignora maiúsculas inclusive em letras acentuadas e espaços nas pontas', () => {
    expect(chaveDeNome(' SAÚDE ')).toBe(chaveDeNome('Saúde'))
    expect(chaveDeNome('ÁGUA')).toBe('água')
  })

  it('mantém acentos como diferença', () => {
    expect(chaveDeNome('Saúde')).not.toBe(chaveDeNome('Saude'))
  })
})

describe('compararNomes', () => {
  it('ordena em pt-BR, com acento inicial junto da letra base', () => {
    expect(['Zona', 'Água', 'educação', 'Educação física', 'banco'].sort(compararNomes)).toEqual([
      'Água',
      'banco',
      'educação',
      'Educação física',
      'Zona',
    ])
  })
})
