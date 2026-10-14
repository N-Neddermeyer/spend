import { describe, expect, it, vi } from 'vitest'
import type { Oferta } from '../../shared/schemas/cotacao'
import type { ClienteOllama } from '../ollama'
import prompt from '../prompts/extracao.md?raw'
import { conferirOfertas, MAXIMO_DE_CANDIDATAS } from './extracao'

const oferta = (titulo: string, preco: number, loja = 'Magalu'): Oferta => ({ titulo, loja, preco, url: null })
const ofertas = [
  oferta('Geladeira Brastemp Frost Free 400L BRM54JB', 349900),
  oferta('Filtro para geladeira Brastemp', 8990, 'Amazon'),
  oferta('Geladeira Brastemp 400 Litros Inox', 389900, 'Casas Bahia'),
]

function clienteQueResponde(resposta: unknown) {
  const conversarJson = vi.fn(async (_mensagens: unknown, schema: { parse: (valor: unknown) => unknown }) => schema.parse(resposta))
  return { cliente: { modelo: 'gpt-oss:20b', verificar: vi.fn(), conversarJson } as unknown as ClienteOllama, conversarJson }
}

describe('conferirOfertas', () => {
  it('manda a busca e as ofertas numeradas com a loja (sem o preço), e devolve as aceitas sem mexer nelas', async () => {
    const { cliente, conversarJson } = clienteQueResponde({ v: [2, 0, 2] })
    const aceitas = await conferirOfertas(cliente, 'geladeira Brastemp 400 litros', ofertas)
    expect(aceitas).toEqual([ofertas[0], ofertas[2]])
    const [mensagens] = conversarJson.mock.calls[0] ?? []
    expect(mensagens).toEqual([
      { role: 'system', content: prompt },
      {
        role: 'user',
        content:
          'Search: geladeira Brastemp 400 litros\nOffers:\n' +
          '0. Geladeira Brastemp Frost Free 400L BRM54JB | Magalu\n' +
          '1. Filtro para geladeira Brastemp | Amazon\n' +
          '2. Geladeira Brastemp 400 Litros Inox | Casas Bahia',
      },
    ])
  })

  it('número fora da lista não passa no schema (vira JSON inválido e nova tentativa no cliente)', async () => {
    const { cliente, conversarJson } = clienteQueResponde({ v: [3] })
    await expect(conferirOfertas(cliente, 'geladeira', ofertas)).rejects.toThrow()
    const [, schema] = conversarJson.mock.calls[0] ?? []
    expect(() => schema?.parse({ v: [-1] })).toThrow()
    expect(() => schema?.parse({ v: [1.5] })).toThrow()
    expect(() => schema?.parse({ v: [] })).not.toThrow()
  })

  it('lista vazia: nenhuma oferta vale', async () => {
    const { cliente } = clienteQueResponde({ v: [] })
    await expect(conferirOfertas(cliente, 'geladeira', ofertas)).resolves.toEqual([])
  })

  it(`sem ofertas não chama o modelo; com mais de ${MAXIMO_DE_CANDIDATAS}, manda só as primeiras`, async () => {
    const { cliente, conversarJson } = clienteQueResponde({ v: [MAXIMO_DE_CANDIDATAS - 1] })
    await expect(conferirOfertas(cliente, 'geladeira', [])).resolves.toEqual([])
    expect(conversarJson).not.toHaveBeenCalled()

    const muitas = Array.from({ length: MAXIMO_DE_CANDIDATAS + 5 }, (_, indice) => oferta(`Geladeira ${indice}`, 300000 + indice))
    await expect(conferirOfertas(cliente, 'geladeira', muitas)).resolves.toEqual([muitas[MAXIMO_DE_CANDIDATAS - 1]])
    const [mensagens, schema] = conversarJson.mock.calls[0] ?? []
    expect((mensagens as { content: string }[])[1]?.content).not.toContain(`${MAXIMO_DE_CANDIDATAS}. `)
    expect(() => schema?.parse({ v: [MAXIMO_DE_CANDIDATAS] })).toThrow()
  })
})
