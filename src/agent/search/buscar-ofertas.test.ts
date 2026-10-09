import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { buscarNaApify, FalhaNaApify } from './apify-shopping'
import { buscarOfertas, SemOfertas, type Fontes } from './buscar-ofertas'
import { ErroDeBusca } from './ofertas'

const OFERTA = { titulo: 'Geladeira 400L', loja: 'Magalu', preco: 250000, url: null }
const TOKEN = 'apify_api_tokenDeTesteComTamanhoOk123'

function fontes(google: Fontes['google'], apify: Fontes['apify'] = vi.fn(), registrar: Fontes['registrar'] = vi.fn()): Fontes {
  return { google, apify, registrar }
}

describe('buscarOfertas', () => {
  it('usa o Google quando ele traz ofertas e não chama a Apify', async () => {
    const apify = vi.fn()
    const resultado = await buscarOfertas('geladeira', TOKEN, fontes(async () => ({ fonte: 'google', ofertas: [OFERTA] }), apify))
    expect(resultado).toEqual({ fonte: 'google', ofertas: [OFERTA], aviso: null })
    expect(apify).not.toHaveBeenCalled()
  })

  it('cai para a Apify, com aviso, quando o Google falha', async () => {
    const apify = vi.fn(async () => ({ fonte: 'apify' as const, ofertas: [OFERTA] }))
    const resultado = await buscarOfertas(
      'geladeira',
      TOKEN,
      fontes(async () => Promise.reject(new ErroDeBusca('A janela do captcha foi fechada.')), apify),
    )
    expect(apify).toHaveBeenCalledWith('geladeira', TOKEN)
    expect(resultado.fonte).toBe('apify')
    expect(resultado.aviso).toBe('A janela do captcha foi fechada. Usada a busca reserva (Apify).')
  })

  it('cai para a Apify quando o Google não traz ofertas', async () => {
    const resultado = await buscarOfertas(
      'geladeira',
      TOKEN,
      fontes(async () => ({ fonte: 'google', ofertas: [] }), async () => ({ fonte: 'apify', ofertas: [OFERTA] })),
    )
    expect(resultado.aviso).toMatch(/^O Google Shopping não trouxe ofertas\./)
  })

  it('sem token, explica como configurar a reserva', async () => {
    await expect(buscarOfertas('geladeira', null, fontes(async () => ({ fonte: 'google', ofertas: [] })))).rejects.toThrow(
      new SemOfertas('O Google Shopping não trouxe ofertas. Configure um token da Apify em Configurações para usar a busca reserva.'),
    )
  })

  it('se as duas falham, junta os dois motivos', async () => {
    const erro = await buscarOfertas(
      'geladeira',
      TOKEN,
      fontes(async () => Promise.reject(new ErroDeBusca('Sem rede.')), async () => Promise.reject(new ErroDeBusca('Token recusado.'))),
    ).catch((falha: unknown) => falha)
    expect(erro).toBeInstanceOf(SemOfertas)
    expect((erro as Error).message).toBe('Sem rede. A busca reserva também falhou: Token recusado.')
  })
  it('erro inesperado vira mensagem genérica em português e vai para o log', async () => {
    const tecnico = new TypeError('ERR_NAME_NOT_RESOLVED (-105) loading https://www.google.com.br/search?q=x')
    const registrar = vi.fn()
    const resultado = await buscarOfertas(
      'geladeira',
      TOKEN,
      fontes(async () => Promise.reject(tecnico), async () => ({ fonte: 'apify', ofertas: [OFERTA] }), registrar),
    )
    expect(resultado.aviso).toBe('Falha inesperada na busca. Usada a busca reserva (Apify).')
    expect(registrar).toHaveBeenCalledWith(tecnico)
  })
})

describe('buscarNaApify (fetch falso com a resposta real gravada)', () => {
  const itens = readFileSync(join(__dirname, 'fixtures', 'shopping-brastemp-brm54jb.json'), 'utf8')
  const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status })

  it('roda o ator com teto de 6 itens e lê o dataset', async () => {
    const buscar = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ data: { status: 'SUCCEEDED', defaultDatasetId: 'abc' } }))
      .mockResolvedValueOnce(new Response(itens))

    const resultado = await buscarNaApify('Brastemp BRM54JB', TOKEN, buscar)

    const [urlExecucao, opcoes] = buscar.mock.calls[0] ?? []
    expect(String(urlExecucao)).toContain('maxTotalChargeUsd=0.0210')
    expect(opcoes?.headers).toMatchObject({ Authorization: `Bearer ${TOKEN}` })
    expect(JSON.parse(String(opcoes?.body))).toMatchObject({ query: 'Brastemp BRM54JB', country: 'br' })
    expect(String(buscar.mock.calls[1]?.[0])).toContain('/datasets/abc/items')
    expect(resultado.fonte).toBe('apify')
    expect(resultado.ofertas).toHaveLength(5)
  })

  it('token recusado vira mensagem clara', async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(json({ error: 'forbidden' }, 401))
    await expect(buscarNaApify('x', TOKEN, buscar)).rejects.toThrow(new FalhaNaApify('Token da Apify recusado. Confira em Configurações.'))
  })

  it('falha de rede vira mensagem em português', async () => {
    const buscar = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed'))
    await expect(buscarNaApify('x', TOKEN, buscar)).rejects.toThrow(new FalhaNaApify('Não foi possível falar com a Apify. Verifique a internet.'))
  })

  it('execução que não terminou bem é erro', async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(json({ data: { status: 'TIMED-OUT', defaultDatasetId: 'abc' } }))
    await expect(buscarNaApify('x', TOKEN, buscar)).rejects.toThrow('terminou como TIMED-OUT')
  })
})
