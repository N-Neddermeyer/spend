import { describe, expect, it } from 'vitest'
import { passosDoFluxo } from './fluxo'

const situacoes = (...args: Parameters<typeof passosDoFluxo>) => passosDoFluxo(...args).map(({ situacao }) => situacao)

describe('passosDoFluxo', () => {
  it('acompanha as etapas avisadas pelo main', () => {
    expect(situacoes('geladeira', { fase: 'buscando' })).toEqual(['atual', 'pendente', 'pendente'])
    expect(situacoes('geladeira', { fase: 'conferindo' })).toEqual(['feito', 'atual', 'pendente'])
    expect(situacoes('geladeira', { fase: 'salvando', modelo: 'gpt-oss:20b' })).toEqual(['feito', 'feito', 'atual'])
    expect(situacoes('geladeira', { fase: 'pronto', modelo: 'gpt-oss:20b' })).toEqual(['feito', 'feito', 'feito'])
  })

  it('sem assistente, a conferência aparece como pulada, com o motivo', () => {
    const passos = passosDoFluxo('geladeira', { fase: 'pronto', modelo: null })
    expect(passos.map(({ situacao }) => situacao)).toEqual(['feito', 'pulado', 'feito'])
    expect(passos[1]?.rotulo).toMatch(/todos os termos/)
    expect(passosDoFluxo('geladeira', { fase: 'pronto', modelo: null, encontradas: 0 })[1]?.rotulo).toBe(
      'Nenhuma oferta para o assistente conferir',
    )
  })

  it('erro marca a etapa em que parou', () => {
    expect(situacoes('geladeira', { fase: 'erro', faseDoErro: 'buscando' })).toEqual(['falhou', 'pendente', 'pendente'])
    expect(situacoes('geladeira', { fase: 'erro', faseDoErro: 'conferindo' })).toEqual(['feito', 'falhou', 'pendente'])
    expect(situacoes('geladeira', { fase: 'erro', faseDoErro: 'salvando' })).toEqual(['feito', 'feito', 'falhou'])
  })

  it('mostra a busca usada', () => {
    expect(passosDoFluxo('geladeira Brastemp 400 litros', { fase: 'buscando' })[0]?.rotulo).toBe(
      'Buscar ofertas de “geladeira Brastemp 400 litros” no Google Shopping',
    )
  })
})
