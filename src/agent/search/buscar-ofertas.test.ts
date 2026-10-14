import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { Oferta } from '../../shared/schemas/cotacao'
import { criarApifyShopping, FalhaNaApify } from './apify-shopping'
import { buscarOfertas, SemOfertas } from './buscar-ofertas'
import { ErroDeBusca, type SearchProvider } from './search-provider'

const OFERTA = { titulo: 'Geladeira 400L', loja: 'Magalu', preco: 250000, url: null }
const TOKEN = 'apify_api_tokenDeTesteComTamanhoOk123'

// Provedor falso que segue o contrato SearchProvider.
function provedor(fonte: SearchProvider['fonte'], buscar: (termo: string) => Promise<Oferta[]>) {
  return { fonte, buscar: vi.fn(buscar) }
}
const google = (buscar: (termo: string) => Promise<Oferta[]>) => provedor('google', buscar)
const apify = (buscar: (termo: string) => Promise<Oferta[]> = async () => [OFERTA]) => provedor('apify', buscar)

describe('buscarOfertas', () => {
  it('usa a principal quando ela traz ofertas e não chama a reserva', async () => {
    const reserva = apify()
    const resultado = await buscarOfertas('geladeira', { principal: google(async () => [OFERTA]), reserva, registrar: vi.fn() })
    expect(resultado).toEqual({ fonte: 'google', ofertas: [OFERTA], aviso: null })
    expect(reserva.buscar).not.toHaveBeenCalled()
  })

  it('cai para a reserva, com aviso, quando a principal falha', async () => {
    const reserva = apify()
    const resultado = await buscarOfertas('geladeira', {
      principal: google(async () => Promise.reject(new ErroDeBusca('A janela do captcha foi fechada.'))),
      reserva,
      registrar: vi.fn(),
    })
    expect(reserva.buscar).toHaveBeenCalledWith('geladeira')
    expect(resultado.fonte).toBe('apify')
    expect(resultado.aviso).toBe('A janela do captcha foi fechada. Usada a busca reserva (Apify).')
  })

  it('cai para a reserva quando a principal não traz ofertas', async () => {
    const resultado = await buscarOfertas('geladeira', { principal: google(async () => []), reserva: apify(), registrar: vi.fn() })
    expect(resultado.aviso).toMatch(/^O Google Shopping não trouxe ofertas\./)
  })

  it('sem reserva (sem token), explica como configurar', async () => {
    await expect(buscarOfertas('geladeira', { principal: google(async () => []), reserva: null, registrar: vi.fn() })).rejects.toThrow(
      new SemOfertas('O Google Shopping não trouxe ofertas. Configure um token da Apify em Configurações para usar a busca reserva.'),
    )
  })

  it('se as duas falham, junta os dois motivos', async () => {
    const erro = await buscarOfertas('geladeira', {
      principal: google(async () => Promise.reject(new ErroDeBusca('Sem rede.'))),
      reserva: apify(async () => Promise.reject(new ErroDeBusca('Token recusado.'))),
      registrar: vi.fn(),
    }).catch((falha: unknown) => falha)
    expect(erro).toBeInstanceOf(SemOfertas)
    expect((erro as Error).message).toBe('Sem rede. A busca reserva também falhou: Token recusado.')
  })

  it('erro inesperado vira mensagem genérica em português e vai para o log', async () => {
    const tecnico = new TypeError('ERR_NAME_NOT_RESOLVED (-105) loading https://www.google.com.br/search?q=x')
    const registrar = vi.fn()
    const resultado = await buscarOfertas('geladeira', { principal: google(async () => Promise.reject(tecnico)), reserva: apify(), registrar })
    expect(resultado.aviso).toBe('Falha inesperada na busca. Usada a busca reserva (Apify).')
    expect(registrar).toHaveBeenCalledWith(tecnico)
  })
})

describe('criarApifyShopping (fetch falso com a resposta real gravada)', () => {
  const itens = readFileSync(join(__dirname, 'fixtures', 'shopping-brastemp-brm54jb.json'), 'utf8')
  const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status })

  it('segue o contrato: roda o ator com teto de 6 itens e devolve as ofertas', async () => {
    const buscar = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ data: { status: 'SUCCEEDED', defaultDatasetId: 'abc' } }))
      .mockResolvedValueOnce(new Response(itens))

    const reserva: SearchProvider = criarApifyShopping(TOKEN, buscar)
    const ofertas = await reserva.buscar('Brastemp BRM54JB')

    const [urlExecucao, opcoes] = buscar.mock.calls[0] ?? []
    expect(String(urlExecucao)).toContain('maxTotalChargeUsd=0.0210')
    expect(opcoes?.headers).toMatchObject({ Authorization: `Bearer ${TOKEN}` })
    expect(JSON.parse(String(opcoes?.body))).toMatchObject({ query: 'Brastemp BRM54JB', country: 'br' })
    expect(String(buscar.mock.calls[1]?.[0])).toContain('/datasets/abc/items')
    expect(reserva.fonte).toBe('apify')
    expect(ofertas).toHaveLength(5)
    expect(ofertas[0]).toMatchObject({ loja: 'Amazon.com.br - Seller', preco: 309770 })
  })

  it('token recusado vira mensagem clara', async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(json({ error: 'forbidden' }, 401))
    await expect(criarApifyShopping(TOKEN, buscar).buscar('x')).rejects.toThrow(new FalhaNaApify('Token da Apify recusado. Confira em Configurações.'))
  })

  it('falha de rede vira mensagem em português', async () => {
    const buscar = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('fetch failed'))
    await expect(criarApifyShopping(TOKEN, buscar).buscar('x')).rejects.toThrow(
      new FalhaNaApify('Não foi possível falar com a Apify. Verifique a internet.'),
    )
  })

  it('execução que não terminou bem é erro', async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(json({ data: { status: 'TIMED-OUT', defaultDatasetId: 'abc' } }))
    await expect(criarApifyShopping(TOKEN, buscar).buscar('x')).rejects.toThrow('terminou como TIMED-OUT')
  })
})
