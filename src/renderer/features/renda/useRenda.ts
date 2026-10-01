import { useEffect, useState } from 'react'
import { competenciaDe } from '../../../core/competencia'
import type { DetalheRenda, NovaRenda, Renda } from '../../../shared/schemas/renda'
import { chamar } from '../../app/api'

function competenciaDeHoje(): string {
  return competenciaDe(new Date().toLocaleDateString('sv-SE'))
}

interface Dados {
  historico: Renda[]
  dependentes: number
  detalhe: DetalheRenda | null
}

const VAZIO: Dados = { historico: [], dependentes: 0, detalhe: null }

export function useRenda() {
  const [competencia, setCompetencia] = useState(competenciaDeHoje)
  const [versao, setVersao] = useState(0)
  const [dados, setDados] = useState<Dados>(VAZIO)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let atual = true
    Promise.all([chamar('renda:obter', {}), chamar('renda:detalhe', { competencia })])
      .then(([renda, detalhe]) => {
        if (!atual) return
        setDados({ ...renda, detalhe })
        setErro(null)
      })
      .catch((falha: unknown) => atual && setErro(falha instanceof Error ? falha.message : String(falha)))
    return () => {
      atual = false
    }
  }, [competencia, versao])

  async function alterar(acao: Promise<unknown>): Promise<void> {
    await acao
    setVersao((anterior) => anterior + 1)
  }

  return {
    ...dados,
    competencia,
    erro,
    setCompetencia,
    salvar: (renda: NovaRenda) => alterar(chamar('renda:salvar', renda)),
    excluir: (id: number) => alterar(chamar('renda:excluir', { id })),
    definirDependentes: (dependentes: number) => alterar(chamar('renda:definirDependentes', { dependentes })),
  }
}
