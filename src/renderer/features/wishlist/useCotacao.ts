import { useState } from 'react'
import type { Cotacao } from '../../../shared/schemas/cotacao'
import { chamar, mensagemDeErro } from '../../app/api'

export function useCotacao(onResultado: (cotacao: Cotacao | undefined) => void) {
  const [erro, setErro] = useState<string>()
  const [pesquisando, setPesquisando] = useState(false)

  async function cotar(produto: string) {
    setPesquisando(true)
    setErro(undefined)
    try {
      const nova = await chamar('cotacao:pesquisar', { produto })
      onResultado(nova)
    } catch (falha) {
      onResultado(undefined)
      setErro(mensagemDeErro(falha))
    } finally {
      setPesquisando(false)
    }
  }

  return { erro, pesquisando, cotar }
}
