import { describe, expect, it, vi } from 'vitest'
import { MAXIMO_DE_CANDIDATAS } from '../agent/etapas/extracao'
import { ErroOllama, type ClienteOllama } from '../agent/ollama'
import type { Oferta } from '../shared/schemas/cotacao'
import type { Segredo } from './cofre'
import { cotacaoParaSalvar, criarCotador } from './cotador'

const oferta = (titulo: string, preco: number, loja: string): Oferta => ({ titulo, loja, preco, url: null })
// O que o Google traz para "geladeira Brastemp 400 litros": a mesma geladeira escrita de outro
// jeito, um acessório e um anúncio repetido.
const ofertas = [
  oferta('Geladeira Brastemp Frost Free 400L', 349900, 'Magalu'),
  oferta('Refrigerador Brastemp BRM54 400 L', 339900, 'Amazon'),
  oferta('Filtro para geladeira Brastemp 400 litros', 8990, 'Shopee'),
  oferta('Geladeira Brastemp Frost Free 400L', 349900, 'Magalu'),
  oferta('Geladeira Brastemp 400 litros Inox', 389900, 'Casas Bahia'),
]
const tokenApify: Segredo = { ler: () => null, gravar: vi.fn() }
const buscar = vi.fn(async () => ({ fonte: 'google' as const, aviso: null, ofertas }))

function clienteQueResponde(resposta: () => Promise<unknown>) {
  const conversarJson = vi.fn(async (_mensagens: unknown, schema: { parse: (valor: unknown) => unknown }) => schema.parse(await resposta()))
  return { modelo: 'gpt-oss:20b', verificar: vi.fn(), conversarJson } as unknown as ClienteOllama
}

describe('cotador', () => {
  it('sem conferência, vale o filtro por termos (D34) e não chama o assistente', async () => {
    const cliente = vi.fn()
    const cotacao = await criarCotador({ tokenApify, buscar, cliente })('geladeira Brastemp 400 litros')
    expect(cliente).not.toHaveBeenCalled()
    expect(cotacao.modelo).toBeNull()
    expect(cotacao.ofertas.map(({ loja }) => loja)).toEqual(['Shopee', 'Magalu', 'Casas Bahia'])
  })

  it('com conferência, valem as ofertas que o assistente aceitou, sem repetidas, e o core faz as contas', async () => {
    // Índices na lista sem a repetida: 0 Magalu, 1 Amazon, 2 Shopee (filtro), 3 Casas Bahia.
    const cliente = clienteQueResponde(async () => ({ v: [0, 1, 3] }))
    const cotacao = await criarCotador({ tokenApify, buscar, cliente: () => cliente })('geladeira Brastemp 400 litros', { conferir: true })
    expect(cotacao).toMatchObject({ encontradas: 4, modelo: 'gpt-oss:20b', media: 359900, mediana: 349900, maximo: 389900, baixaConfianca: false })
    expect(cotacao.ofertas.map(({ loja }) => loja)).toEqual(['Amazon', 'Magalu', 'Casas Bahia'])
    expect(cotacaoParaSalvar(cotacao)).toMatchObject({ consulta: 'geladeira Brastemp 400 litros', minimo: 339900, modelo: 'gpt-oss:20b', baixaConfianca: false })
  })

  it(`o assistente vê no máximo ${MAXIMO_DE_CANDIDATAS} ofertas, e "encontradas" conta só essas`, async () => {
    const muitas = Array.from({ length: MAXIMO_DE_CANDIDATAS + 10 }, (_, indice) => oferta(`Geladeira ${indice}`, 300000 + indice, 'Loja'))
    const cliente = clienteQueResponde(async () => ({ v: [] }))
    const cotacao = await criarCotador({ tokenApify, buscar: async () => ({ fonte: 'google', aviso: null, ofertas: muitas }), cliente: () => cliente })(
      'geladeira',
      { conferir: true },
    )
    expect(cotacao.encontradas).toBe(MAXIMO_DE_CANDIDATAS)
  })

  it('sem ofertas, o assistente não é chamado e a cotação não diz que ele conferiu', async () => {
    const cliente = clienteQueResponde(async () => ({ v: [] }))
    const aoAvancar = vi.fn()
    const cotacao = await criarCotador({ tokenApify, buscar: async () => ({ fonte: 'apify', aviso: null, ofertas: [] }), cliente: () => cliente })(
      'geladeira',
      { conferir: true, aoAvancar },
    )
    expect(cotacao).toMatchObject({ encontradas: 0, modelo: null, media: null })
    expect(cliente.conversarJson).not.toHaveBeenCalled()
    expect(aoAvancar.mock.calls).toEqual([['buscando']])
  })

  it('se o assistente falha, volta ao filtro por termos e avisa', async () => {
    const cliente = clienteQueResponde(async () => Promise.reject(new ErroOllama('O Ollama não respondeu a tempo.')))
    const cotacao = await criarCotador({ tokenApify, buscar, cliente: () => cliente })('geladeira Brastemp 400 litros', { conferir: true })
    expect(cotacao.modelo).toBeNull()
    expect(cotacao.aviso).toBe('Assistente indisponível: O Ollama não respondeu a tempo. Valeram as ofertas com todos os termos.')
    expect(cotacao.ofertas).toHaveLength(3)
  })

  it('o aviso da busca reserva continua junto do aviso do assistente', async () => {
    const reserva = vi.fn(async () => ({ fonte: 'apify' as const, aviso: 'Usada a busca reserva (Apify).', ofertas }))
    const cotacao = await criarCotador({
      tokenApify,
      buscar: reserva,
      cliente: () => {
        throw new ErroOllama('Chave do Ollama Cloud não configurada.')
      },
    })('geladeira', { conferir: true })
    expect(cotacao.aviso).toBe(
      'Usada a busca reserva (Apify). Assistente indisponível: Chave do Ollama Cloud não configurada. Valeram as ofertas com todos os termos.',
    )
  })

  it('erro inesperado não vira cotação', async () => {
    const cliente = clienteQueResponde(async () => Promise.reject(new TypeError('bug')))
    await expect(criarCotador({ tokenApify, buscar, cliente: () => cliente })('geladeira', { conferir: true })).rejects.toThrow('bug')
  })

  it('assistente que não aceita nenhuma oferta: sem cotação para salvar', async () => {
    const cliente = clienteQueResponde(async () => ({ v: [] }))
    const cotacao = await criarCotador({ tokenApify, buscar, cliente: () => cliente })('geladeira', { conferir: true })
    expect(cotacao).toMatchObject({ encontradas: 4, ofertas: [], media: null })
    expect(cotacaoParaSalvar(cotacao)).toBeNull()
  })
})
