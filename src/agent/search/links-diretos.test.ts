import { describe, expect, it, vi } from 'vitest'
import { comLinksDiretos } from './links-diretos'

const GOTO = 'https://www.google.com.br/goto?url=CAES0AEB6zsw'
const AMAZON = 'https://www.amazon.com.br/Geladeira-Brastemp-Duplex-litros-Branca/dp/B07FXZ8TR6?psc=1'
const oferta = (url: string | null) => ({ titulo: 'Geladeira 375L', loja: 'Amazon', preco: 252383, url })
const redireciona = (destino: string | null) => new Response(null, { status: 302, headers: destino ? { location: destino } : {} })

describe('comLinksDiretos', () => {
  it('troca o /goto do Google pela página da loja (sem seguir o redirecionamento)', async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(redireciona(AMAZON))
    expect(await comLinksDiretos([oferta(GOTO)], buscar)).toEqual([oferta(AMAZON)])
    expect(buscar).toHaveBeenCalledWith(GOTO, expect.objectContaining({ redirect: 'manual' }))
  })

  it('resolve cada link uma vez e deixa os links de loja como estão', async () => {
    const buscar = vi.fn<typeof fetch>().mockImplementation(async () => redireciona(AMAZON))
    const ofertas = await comLinksDiretos([oferta(GOTO), oferta(GOTO), oferta('https://www.magazineluiza.com.br/p/1'), oferta(null)], buscar)
    expect(buscar).toHaveBeenCalledTimes(1)
    expect(ofertas.map(({ url }) => url)).toEqual([AMAZON, AMAZON, 'https://www.magazineluiza.com.br/p/1', null])
  })

  it('resolve no máximo 5 ao mesmo tempo', async () => {
    let abertas = 0
    let pico = 0
    const buscar = vi.fn<typeof fetch>().mockImplementation(async () => {
      pico = Math.max(pico, ++abertas)
      await new Promise((resolver) => setTimeout(resolver, 5))
      abertas--
      return redireciona(AMAZON)
    })
    const ofertas = await comLinksDiretos(Array.from({ length: 12 }, (_, n) => oferta(`${GOTO}${n}`)), buscar)
    expect(buscar).toHaveBeenCalledTimes(12)
    expect(pico).toBe(5)
    expect(ofertas.every(({ url }) => url === AMAZON)).toBe(true)
  })

  it('sem destino válido, a oferta fica sem link (nunca o Google)', async () => {
    const casos: [string, () => Promise<Response>][] = [
      ['sem location', async () => redireciona(null)],
      ['volta para o Google', async () => redireciona('https://www.google.com/shopping/product/1')],
      ['http sem TLS', async () => redireciona('http://loja.com.br/p/1')],
      ['relativo', async () => redireciona('/p/1')],
      ['javascript:', async () => redireciona('javascript:alert(1)')],
      ['file:', async () => redireciona('file:///C:/Windows/notepad.exe')],
      ['falha de rede', async () => Promise.reject(new TypeError('fetch failed'))],
    ]
    for (const [caso, resposta] of casos) {
      const buscar = vi.fn<typeof fetch>().mockImplementation(resposta)
      expect(await comLinksDiretos([oferta(GOTO)], buscar), caso).toEqual([oferta(null)])
    }
  })
})
