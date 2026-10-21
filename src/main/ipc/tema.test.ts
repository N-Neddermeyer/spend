import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { canais } from '../../shared/ipc'
import { abrirBanco, type Banco } from '../db/connection'
import { migrar } from '../db/migrate'
import { criarRepositorioConfig } from '../db/repositories/config'
import { criarHandlersTema } from './tema'

let banco: Banco
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
})
afterEach(() => banco.close())

describe('handlers do tema (T-26)', () => {
  it('padrão sem nada gravado; grava e lê claro e escuro', async () => {
    const handlers = criarHandlersTema({ config: criarRepositorioConfig(banco) })
    expect(await handlers['config:obterTema']({})).toBe('padrao')
    expect(await handlers['config:definirTema']({ tema: 'claro' })).toBe('claro')
    expect(await criarHandlersTema({ config: criarRepositorioConfig(banco) })['config:obterTema']({})).toBe('claro')
    expect(await handlers['config:definirTema']({ tema: 'escuro' })).toBe('escuro')
  })

  it('o canal recusa tema fora dos três', () => {
    const entrada = canais['config:definirTema'].entrada
    expect(entrada.safeParse({ tema: 'padrao' }).success).toBe(true)
    expect(entrada.safeParse({ tema: 'azul' }).success).toBe(false)
  })
})
