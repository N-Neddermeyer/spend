import { useCallback, useState } from 'react'
import type { PersonalizacaoDashboard } from '../../../shared/schemas/dashboard'
import { chamar, mensagemDeErro } from '../../app/api'
import { useCarregar } from '../../app/useCarregar'
import { PERSONALIZACAO_VAZIA } from './cores'

// Cores e posições dos gráficos do Dashboard (T-26). A prévia vale na hora (seletor aberto,
// nó sendo solto) e continua na tela depois de gravar, até a recarga trazer o gravado;
// fechar o painel limpa a prévia (`visualizar(undefined)`), e vale o que está no banco.
export function usePersonalizacao() {
  const carregar = useCallback(() => chamar('dashboard:obterPersonalizacao', {}), [])
  const { dados, erro: erroAoCarregar, alterar } = useCarregar(carregar)
  const [previa, setPrevia] = useState<PersonalizacaoDashboard>()
  const [erro, setErro] = useState<string>()
  const atual = previa ?? dados ?? PERSONALIZACAO_VAZIA

  async function salvar(nova: PersonalizacaoDashboard) {
    setPrevia(nova)
    try {
      await alterar(chamar('dashboard:definirPersonalizacao', nova))
      setErro(undefined)
    } catch (falha) {
      // Não gravou: a tela volta ao que está no banco.
      setPrevia(undefined)
      setErro(mensagemDeErro(falha))
    }
  }

  return { personalizacao: atual, erro: erro ?? erroAoCarregar, visualizar: setPrevia, salvar }
}

export type Personalizacao = ReturnType<typeof usePersonalizacao>
