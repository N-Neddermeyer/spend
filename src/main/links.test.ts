import { describe, expect, it } from 'vitest'
import { linkExterno } from './links'

describe('linkExterno', () => {
  it('aceita http e https', () => {
    expect(linkExterno('https://www.google.com/search?q=geladeira&tbm=shop')).toBe('https://www.google.com/search?q=geladeira&tbm=shop')
    expect(linkExterno('http://loja.com.br/produto')).toBe('http://loja.com.br/produto')
  })

  it('recusa outros esquemas e texto que não é URL', () => {
    expect(linkExterno('file:///C:/Windows/System32/calc.exe')).toBeNull()
    expect(linkExterno('javascript:alert(1)')).toBeNull()
    expect(linkExterno('ms-settings:')).toBeNull()
    expect(linkExterno('não é link')).toBeNull()
  })
})
