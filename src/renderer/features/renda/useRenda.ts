import { useCallback, useState } from 'react'
import type { NovaRenda } from '../../../shared/schemas/renda'
import { chamar } from '../../app/api'
import { competenciaDeHoje } from '../../app/datas'
import { useCarregar } from '../../app/useCarregar'

export function useRenda() {
  const [competencia, setCompetencia] = useState(competenciaDeHoje)
  const carregar = useCallback(async () => {
    const [renda, detalhe] = await Promise.all([chamar('renda:obter', {}), chamar('renda:detalhe', { competencia })])
    return { ...renda, detalhe }
  }, [competencia])
  const { dados, erro, alterar } = useCarregar(carregar)

  return {
    historico: dados?.historico ?? [],
    dependentes: dados?.dependentes ?? 0,
    detalhe: dados?.detalhe ?? null,
    competencia,
    erro,
    setCompetencia,
    salvar: (renda: NovaRenda) => alterar(chamar('renda:salvar', renda)),
    excluir: (id: number) => alterar(chamar('renda:excluir', { id })),
    definirDependentes: (dependentes: number) => alterar(chamar('renda:definirDependentes', { dependentes })),
  }
}
