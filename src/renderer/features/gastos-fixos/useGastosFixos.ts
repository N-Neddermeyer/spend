import { useCallback } from 'react'
import type { Entrada } from '../../../shared/ipc'
import type { NovaCategoria } from '../../../shared/schemas/gastos-fixos'
import { chamar } from '../../app/api'
import { useCarregar } from '../../app/useCarregar'

export function useGastosFixos() {
  const carregar = useCallback(() => chamar('gastosFixos:listar', {}), [])
  const { dados, erro, alterar } = useCarregar(carregar)

  return {
    carregado: dados !== undefined,
    gastos: dados?.gastos ?? [],
    categorias: dados?.categorias ?? [],
    totalMensal: dados?.totalMensal ?? 0,
    erro,
    salvar: (gasto: Entrada<'gastosFixos:salvar'>) => alterar(chamar('gastosFixos:salvar', gasto)),
    excluir: (id: number) => alterar(chamar('gastosFixos:excluir', { id })),
    criarCategoria: (categoria: NovaCategoria) => alterar(chamar('categorias:criar', categoria)),
  }
}
