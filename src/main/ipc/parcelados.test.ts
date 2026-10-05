import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, type Banco } from '../db/connection'
import { migrar } from '../db/migrate'
import { criarRepositorioParcelados } from '../db/repositories/parcelados'
import { criarHandlersParcelados } from './parcelados'

let banco: Banco
let handlers: ReturnType<typeof criarHandlersParcelados>
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
  handlers = criarHandlersParcelados({ parcelados: criarRepositorioParcelados(banco) })
})
afterEach(() => banco.close())

const novo = (descricao: string, valorTotal: number, numParcelas: number, dataPrimeiraParcela: string) => ({
  descricao,
  valorTotal,
  numParcelas,
  dataPrimeiraParcela,
  origemWishlistId: null,
  quitadoEm: null,
})

describe('handlers de parcelados', () => {
  it('lista ordenado pelo término, com progresso e total do mês', async () => {
    await handlers['parcelados:salvar'](novo('Notebook', 100000, 10, '2026-05-05'))
    await handlers['parcelados:salvar'](novo('Geladeira', 100000, 3, '2026-11-10'))
    await handlers['parcelados:salvar'](novo('Fone', 30000, 3, '2026-06-01'))

    const { itens, totalNoMes } = await handlers['parcelados:listar']({ competencia: '2026-07' })
    expect(itens.map((item) => [item.parcelado.descricao, item.ultimaCompetencia])).toEqual([
      ['Fone', '2026-08'],
      ['Geladeira', '2027-01'],
      ['Notebook', '2027-02'],
    ])
    expect(itens[2]?.situacao).toMatchObject({ parcelaAtual: 3, parcelasRestantes: 8 })
    expect(itens[1]).toMatchObject({ valorNoMes: 0, situacao: { parcelaAtual: null, encerrado: false } })
    expect(totalNoMes).toBe(10000 + 10000)
  })

  it('edita pelo mesmo canal', async () => {
    const criado = await handlers['parcelados:salvar'](novo('Notebook', 100000, 10, '2026-05-05'))
    const editado = await handlers['parcelados:salvar']({ ...criado, numParcelas: 5 })
    expect(editado).toMatchObject({ id: criado.id, numParcelas: 5 })
  })

  it('quitação antecipada encerra as parcelas futuras; desfazer volta ao original', async () => {
    const { id } = await handlers['parcelados:salvar'](novo('Notebook', 100000, 10, '2026-05-05'))
    await handlers['parcelados:quitar']({ id, competencia: '2026-08' })

    const emAgosto = await handlers['parcelados:listar']({ competencia: '2026-08' })
    expect(emAgosto.totalNoMes).toBe(70000)
    expect(emAgosto.itens[0]).toMatchObject({ ultimaCompetencia: '2026-08' })
    const emSetembro = await handlers['parcelados:listar']({ competencia: '2026-09' })
    expect(emSetembro.totalNoMes).toBe(0)
    expect(emSetembro.itens[0]?.situacao.encerrado).toBe(true)

    await handlers['parcelados:quitar']({ id, competencia: null })
    expect((await handlers['parcelados:listar']({ competencia: '2026-09' })).totalNoMes).toBe(10000)
  })

  it('editar mantém a quitação e a origem gravadas, mesmo com formulário desatualizado', async () => {
    const criado = await handlers['parcelados:salvar']({ ...novo('Notebook', 100000, 10, '2026-05-05'), origemWishlistId: 3 })
    const formularioAberto = { ...criado }
    await handlers['parcelados:quitar']({ id: criado.id, competencia: '2026-08' })

    const salvo = await handlers['parcelados:salvar']({ ...formularioAberto, descricao: 'Notebook novo', origemWishlistId: null })
    expect(salvo).toMatchObject({ descricao: 'Notebook novo', quitadoEm: '2026-08', origemWishlistId: 3 })
  })

  it('editar a 1ª parcela para depois da quitação é recusado com mensagem', async () => {
    const criado = await handlers['parcelados:salvar'](novo('Notebook', 100000, 10, '2026-05-05'))
    await handlers['parcelados:quitar']({ id: criado.id, competencia: '2026-08' })
    await expect(async () =>
      handlers['parcelados:salvar']({ ...criado, dataPrimeiraParcela: '2026-09-01' }),
    ).rejects.toThrow('A quitação não pode ser antes da 1ª parcela (setembro de 2026)')
  })

  it('recusa quitação antes da 1ª parcela e exclui', async () => {
    const { id } = await handlers['parcelados:salvar'](novo('Notebook', 100000, 10, '2026-05-05'))
    await expect(async () => handlers['parcelados:quitar']({ id, competencia: '2026-04' })).rejects.toThrow(
      'A quitação não pode ser antes da 1ª parcela (maio de 2026)',
    )
    await handlers['parcelados:excluir']({ id })
    expect((await handlers['parcelados:listar']({ competencia: '2026-05' })).itens).toEqual([])
  })
})
