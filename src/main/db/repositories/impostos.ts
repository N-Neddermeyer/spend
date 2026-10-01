import { valorVigente } from '../../../core/vigencia'
import { tabelaImpostoSchema, type TabelaImposto, type TipoImposto } from '../../../shared/schemas/impostos'
import type { Banco } from '../connection'

interface LinhaTabelaImposto {
  tipo: string
  vigente_desde: string
  parametros: string
}

type TabelaDoTipo<T extends TipoImposto> = Extract<TabelaImposto, { tipo: T }>

function paraTabela(linha: LinhaTabelaImposto): TabelaImposto {
  return tabelaImpostoSchema.parse({
    tipo: linha.tipo,
    vigenteDesde: linha.vigente_desde,
    parametros: JSON.parse(linha.parametros),
  })
}

export function criarRepositorioImpostos(banco: Banco) {
  const selecionarPorTipo = banco.prepare<[string], LinhaTabelaImposto>(
    'SELECT tipo, vigente_desde, parametros FROM tabelas_impostos WHERE tipo = ? ORDER BY vigente_desde',
  )
  const inserir = banco.prepare<[string, string, string]>(
    'INSERT INTO tabelas_impostos (tipo, vigente_desde, parametros) VALUES (?, ?, ?)',
  )

  function listar<T extends TipoImposto>(tipo: T): TabelaDoTipo<T>[] {
    return selecionarPorTipo.all(tipo).map(paraTabela) as TabelaDoTipo<T>[]
  }

  return {
    listar,

    vigente<T extends TipoImposto>(tipo: T, competencia: string): TabelaDoTipo<T> | undefined {
      return valorVigente(listar(tipo), competencia)
    },

    salvar(tabela: TabelaImposto): void {
      const valida = tabelaImpostoSchema.parse(tabela)
      inserir.run(valida.tipo, valida.vigenteDesde, JSON.stringify(valida.parametros))
    },
  }
}

export type RepositorioImpostos = ReturnType<typeof criarRepositorioImpostos>
