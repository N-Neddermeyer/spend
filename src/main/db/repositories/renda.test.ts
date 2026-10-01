import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, type Banco } from '../connection'
import { migrar } from '../migrate'
import { criarRepositorioRenda } from './renda'

let banco: Banco
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
})
afterEach(() => banco.close())

describe('repositório de renda', () => {
  it('reajuste cria registro novo sem apagar o histórico', () => {
    const renda = criarRepositorioRenda(banco)
    renda.salvar({ vigenteDesde: '2026-01-01', salarioBruto: 500000 })
    renda.salvar({ vigenteDesde: '2026-07-15', salarioBruto: 600000 })

    expect(renda.listar().map(({ vigenteDesde, salarioBruto }) => [vigenteDesde, salarioBruto])).toEqual([
      ['2026-07-15', 600000],
      ['2026-01-01', 500000],
    ])
  })

  it('mesma data de vigência corrige o valor em vez de duplicar', () => {
    const renda = criarRepositorioRenda(banco)
    const original = renda.salvar({ vigenteDesde: '2026-01-01', salarioBruto: 500000 })
    const corrigida = renda.salvar({ vigenteDesde: '2026-01-01', salarioBruto: 510000 })

    expect(corrigida.id).toBe(original.id)
    expect(renda.listar()).toEqual([corrigida])
  })

  it('exclui pelo id', () => {
    const renda = criarRepositorioRenda(banco)
    const { id } = renda.salvar({ vigenteDesde: '2026-01-01', salarioBruto: 500000 })
    renda.excluir(id)
    expect(renda.listar()).toEqual([])
  })

  it('rejeita valor não inteiro, zero ou data inválida', () => {
    const renda = criarRepositorioRenda(banco)
    expect(() => renda.salvar({ vigenteDesde: '2026-01-01', salarioBruto: 5000.5 })).toThrow()
    expect(() => renda.salvar({ vigenteDesde: '2026-01-01', salarioBruto: 0 })).toThrow()
    expect(() => renda.salvar({ vigenteDesde: '2026-02-31', salarioBruto: 500000 })).toThrow()
  })
})
