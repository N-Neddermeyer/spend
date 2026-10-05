import { useCallback, useState } from 'react'
import { chamar } from '../../app/api'
import { competenciaDeHoje } from '../../app/datas'
import { useCarregar } from '../../app/useCarregar'

export function useDashboard() {
  const [competencia, setCompetencia] = useState(competenciaDeHoje)
  const carregar = useCallback(() => chamar('dashboard:obter', { competencia }), [competencia])
  const { dados, erro } = useCarregar(carregar)
  return { competencia, setCompetencia, dados, erro }
}
