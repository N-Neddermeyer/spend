import { formatarCompetencia } from '../../core/competencia'
import {
  parcelaNaCompetencia,
  situacaoNaCompetencia,
  totalDeParcelasNaCompetencia,
  ultimaCompetencia,
} from '../../core/parcelados/parcelados'
import { compararNomes } from '../../core/texto'
import {
  competenciaDaPrimeiraParcela,
  quitacaoAntesDaPrimeiraParcela,
  type ParceladoNoMes,
} from '../../shared/schemas/parcelados'
import type { RepositorioParcelados } from '../db/repositories/parcelados'
import { ErroParaUsuario } from '../erros'
import type { Handlers } from './index'

type CanaisParcelados = 'parcelados:listar' | 'parcelados:salvar' | 'parcelados:excluir' | 'parcelados:quitar'

function exigirQuitacaoValida(dataPrimeiraParcela: string, quitadoEm: string | null): void {
  if (!quitacaoAntesDaPrimeiraParcela(dataPrimeiraParcela, quitadoEm)) return
  const primeira = formatarCompetencia(competenciaDaPrimeiraParcela(dataPrimeiraParcela))
  throw new ErroParaUsuario(`A quitação não pode ser antes da 1ª parcela (${primeira})`)
}

// Lista ordenada pelo término; desempate pela descrição.
function ordenarPeloTermino(a: ParceladoNoMes, b: ParceladoNoMes): number {
  if (a.ultimaCompetencia !== b.ultimaCompetencia) return a.ultimaCompetencia < b.ultimaCompetencia ? -1 : 1
  return compararNomes(a.parcelado.descricao, b.parcelado.descricao)
}

export function criarHandlersParcelados({ parcelados }: { parcelados: RepositorioParcelados }): Pick<
  Handlers,
  CanaisParcelados
> {
  return {
    'parcelados:listar': ({ competencia }) => {
      const todos = parcelados.listar()
      const itens = todos
        .map((parcelado) => ({
          parcelado,
          situacao: situacaoNaCompetencia(parcelado, competencia),
          valorNoMes: parcelaNaCompetencia(parcelado, competencia)?.valor ?? 0,
          ultimaCompetencia: ultimaCompetencia(parcelado),
        }))
        .sort(ordenarPeloTermino)
      return { itens, totalNoMes: totalDeParcelasNaCompetencia(todos, competencia) }
    },
    'parcelados:salvar': ({ id, ...dados }) => {
      if (id === undefined) return parcelados.criar(dados)
      // Quitação e origem só mudam pelos próprios fluxos: a edição mantém o que está no banco,
      // mesmo que o formulário tenha sido aberto antes de uma quitação.
      const { quitadoEm, origemWishlistId } = parcelados.obter(id)
      exigirQuitacaoValida(dados.dataPrimeiraParcela, quitadoEm)
      return parcelados.editar(id, { ...dados, quitadoEm, origemWishlistId })
    },
    'parcelados:excluir': ({ id }) => {
      parcelados.excluir(id)
      return {}
    },
    'parcelados:quitar': ({ id, competencia }) => {
      const atual = parcelados.obter(id)
      exigirQuitacaoValida(atual.dataPrimeiraParcela, competencia)
      return parcelados.editar(id, { ...atual, quitadoEm: competencia })
    },
  }
}
