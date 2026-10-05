import { useCallback, useState } from 'react'
import type { Entrada } from '../../../shared/ipc'
import { chamar } from '../../app/api'
import { competenciaDeHoje } from '../../app/datas'
import { useCarregar } from '../../app/useCarregar'

export function useParcelados() {
  const [competencia, setCompetencia] = useState(competenciaDeHoje)
  const carregar = useCallback(() => chamar('parcelados:listar', { competencia }), [competencia])
  const { dados, erro, alterar } = useCarregar(carregar)
  const itens = dados?.itens ?? []

  return {
    carregado: dados !== undefined,
    competencia,
    setCompetencia,
    emAndamento: itens.filter((item) => !item.situacao.encerrado),
    encerrados: itens.filter((item) => item.situacao.encerrado),
    totalNoMes: dados?.totalNoMes ?? 0,
    erro,
    salvar: (parcelado: Entrada<'parcelados:salvar'>) => alterar(chamar('parcelados:salvar', parcelado)),
    excluir: (id: number) => alterar(chamar('parcelados:excluir', { id })),
    quitar: (id: number, quitarEm: string | null) => alterar(chamar('parcelados:quitar', { id, competencia: quitarEm })),
  }
}
