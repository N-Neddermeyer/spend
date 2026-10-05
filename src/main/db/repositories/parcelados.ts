import { novoParceladoSchema, parceladoSchema, type NovoParcelado, type Parcelado } from '../../../shared/schemas/parcelados'
import { ErroParaUsuario } from '../../erros'
import type { Banco } from '../connection'

interface LinhaParcelado {
  id: number
  descricao: string
  valor_total: number
  num_parcelas: number
  data_primeira_parcela: string
  origem_wishlist_id: number | null
  quitado_em: string | null
}

const COLUNAS = 'id, descricao, valor_total, num_parcelas, data_primeira_parcela, origem_wishlist_id, quitado_em'

function paraParcelado(linha: LinhaParcelado): Parcelado {
  return parceladoSchema.parse({
    id: linha.id,
    descricao: linha.descricao,
    valorTotal: linha.valor_total,
    numParcelas: linha.num_parcelas,
    dataPrimeiraParcela: linha.data_primeira_parcela,
    origemWishlistId: linha.origem_wishlist_id,
    quitadoEm: linha.quitado_em,
  })
}

type Parametros = [string, number, number, string, number | null, string | null]

export function criarRepositorioParcelados(banco: Banco) {
  const selecionarTodos = banco.prepare<[], LinhaParcelado>(`SELECT ${COLUNAS} FROM parcelados`)
  const selecionarUm = banco.prepare<[number], LinhaParcelado>(`SELECT ${COLUNAS} FROM parcelados WHERE id = ?`)
  const inserir = banco.prepare<Parametros, LinhaParcelado>(
    `INSERT INTO parcelados (descricao, valor_total, num_parcelas, data_primeira_parcela, origem_wishlist_id, quitado_em)
     VALUES (?, ?, ?, ?, ?, ?) RETURNING ${COLUNAS}`,
  )
  const atualizar = banco.prepare<[...Parametros, number], LinhaParcelado>(
    `UPDATE parcelados SET descricao = ?, valor_total = ?, num_parcelas = ?, data_primeira_parcela = ?,
     origem_wishlist_id = ?, quitado_em = ? WHERE id = ? RETURNING ${COLUNAS}`,
  )
  const apagar = banco.prepare<[number]>('DELETE FROM parcelados WHERE id = ?')

  function parametros(dados: NovoParcelado): Parametros {
    const valido = novoParceladoSchema.parse(dados)
    return [
      valido.descricao,
      valido.valorTotal,
      valido.numParcelas,
      valido.dataPrimeiraParcela,
      valido.origemWishlistId,
      valido.quitadoEm,
    ]
  }

  function encontrado(linha: LinhaParcelado | undefined): Parcelado {
    if (!linha) throw new ErroParaUsuario('Parcelado não encontrado')
    return paraParcelado(linha)
  }

  return {
    listar(): Parcelado[] {
      return selecionarTodos.all().map(paraParcelado)
    },

    obter(id: number): Parcelado {
      return encontrado(selecionarUm.get(id))
    },

    criar(novo: NovoParcelado): Parcelado {
      return encontrado(inserir.get(...parametros(novo)))
    },

    editar(id: number, dados: NovoParcelado): Parcelado {
      return encontrado(atualizar.get(...parametros(dados), id))
    },

    excluir(id: number): void {
      apagar.run(id)
    },
  }
}

export type RepositorioParcelados = ReturnType<typeof criarRepositorioParcelados>
