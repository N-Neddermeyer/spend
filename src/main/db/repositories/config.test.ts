import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { abrirBanco, type Banco } from '../connection'
import { migrar } from '../migrate'
import { criarRepositorioConfig } from './config'

let banco: Banco
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
})
afterEach(() => banco.close())

describe('repositório de config', () => {
  it('devolve o padrão sem linha e o valor gravado depois', () => {
    const config = criarRepositorioConfig(banco)
    expect(config.ler('dependentesIrrf')).toBe(0)
    config.gravar('dependentesIrrf', 2)
    config.gravar('dependentesIrrf', 3)
    expect(config.ler('dependentesIrrf')).toBe(3)
  })

  it('valida o valor ao gravar e ao ler', () => {
    const config = criarRepositorioConfig(banco)
    expect(() => config.gravar('dependentesIrrf', -1)).toThrow()
    banco.prepare('INSERT INTO config (chave, valor) VALUES (?, ?)').run('dependentes_irrf', JSON.stringify('dois'))
    expect(() => config.ler('dependentesIrrf')).toThrow()
  })
})
