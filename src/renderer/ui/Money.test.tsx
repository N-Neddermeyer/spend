import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Money } from './Money'

const NBSP = String.fromCharCode(0xa0)

describe('<Money />', () => {
  it('formata centavos em BRL usando core/money', () => {
    expect(renderToStaticMarkup(<Money centavos={123456} />)).toBe(`<span>R$${NBSP}1.234,56</span>`)
  })
})
