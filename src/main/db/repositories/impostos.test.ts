import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { TabelaInss, TabelaIrrf } from '../../../shared/schemas/impostos'
import { abrirBanco, type Banco } from '../connection'
import { migrar } from '../migrate'
import { criarRepositorioImpostos, type RepositorioImpostos } from './impostos'

// Valores fictícios, só para exercitar o repositório; não são tabelas oficiais.
const inssAntigo: TabelaInss = {
  tipo: 'INSS',
  vigenteDesde: '2025-01-01',
  parametros: {
    faixas: [
      { ate: 100000, aliquotaPontosBase: 750 },
      { ate: 300000, aliquotaPontosBase: 1200 },
    ],
  },
}
const inssNovo: TabelaInss = { ...inssAntigo, vigenteDesde: '2026-01-01' }

const irrf: TabelaIrrf = {
  tipo: 'IRRF',
  vigenteDesde: '2026-01-01',
  parametros: {
    faixas: [
      { ate: 200000, aliquotaPontosBase: 0, deducao: 0 },
      { ate: null, aliquotaPontosBase: 2750, deducao: 50000 },
    ],
    deducaoPorDependente: 18959,
    descontoSimplificado: 50000,
    redutor: { isencaoTotalAte: 400000, reducaoParcialAte: 600000, constante: 90000, coeficienteMilionesimos: 150000 },
  },
}

let banco: Banco
let repositorio: RepositorioImpostos
beforeEach(() => {
  banco = abrirBanco(':memory:')
  migrar(banco)
  repositorio = criarRepositorioImpostos(banco)
})
afterEach(() => banco.close())

describe('repositório de impostos', () => {
  it('salva e lista por tipo, em ordem de vigência', () => {
    repositorio.salvar(inssNovo)
    repositorio.salvar(inssAntigo)
    repositorio.salvar(irrf)

    expect(repositorio.listar('INSS').map((tabela) => tabela.vigenteDesde)).toEqual(['2025-01-01', '2026-01-01'])
    expect(repositorio.listar('IRRF')).toEqual([irrf])
  })

  it('devolve a tabela vigente na competência', () => {
    repositorio.salvar(inssAntigo)
    repositorio.salvar(inssNovo)

    expect(repositorio.vigente('INSS', '2025-12')?.vigenteDesde).toBe('2025-01-01')
    expect(repositorio.vigente('INSS', '2026-01')?.vigenteDesde).toBe('2026-01-01')
    expect(repositorio.vigente('INSS', '2024-12')).toBeUndefined()
    expect(repositorio.vigente('IRRF', '2026-06')).toBeUndefined()
  })

  it('recusa duas tabelas do mesmo tipo com a mesma vigência', () => {
    repositorio.salvar(inssNovo)
    expect(() => repositorio.salvar(inssNovo)).toThrow(/UNIQUE/)
  })

  it('valida as faixas antes de salvar', () => {
    const foraDeOrdem: TabelaInss = {
      ...inssNovo,
      parametros: {
        faixas: [
          { ate: 300000, aliquotaPontosBase: 1200 },
          { ate: 100000, aliquotaPontosBase: 750 },
        ],
      },
    }
    const irrfComUltimaLimitada: TabelaIrrf = {
      ...irrf,
      parametros: { ...irrf.parametros, faixas: [{ ate: 200000, aliquotaPontosBase: 0, deducao: 0 }] },
    }
    const aliquotaFloat = { ...inssNovo, parametros: { faixas: [{ ate: 100000, aliquotaPontosBase: 7.5 }] } }

    expect(() => repositorio.salvar(foraDeOrdem)).toThrow(/ordem crescente/)
    expect(() => repositorio.salvar(irrfComUltimaLimitada)).toThrow(/não tem limite/)
    expect(() => repositorio.salvar(aliquotaFloat)).toThrow()
    expect(repositorio.listar('INSS')).toEqual([])
  })

  it('recusa no banco JSON inválido e data fora do formato', () => {
    const inserir = banco.prepare('INSERT INTO tabelas_impostos (tipo, vigente_desde, parametros) VALUES (?, ?, ?)')
    expect(() => inserir.run('INSS', '2026-01-01', 'não é json')).toThrow()
    expect(() => inserir.run('INSS', '01/01/2026', '{}')).toThrow()
    expect(() => inserir.run('ISS', '2026-01-01', '{}')).toThrow()
  })
})
