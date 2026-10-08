import { useState } from 'react'
import type { Cotacao } from '../../../shared/schemas/cotacao'
import { chamar, mensagemDeErro } from '../../app/api'

export function useCotacao() {
  const [cotacao, setCotacao] = useState<Cotacao>()
  const [erro, setErro] = useState<string>()
  const [pesquisando, setPesquisando] = useState(false)

  async function cotar(produto: string) {
    setPesquisando(true)
    setErro(undefined)
    try {
      setCotacao(await chamar('cotacao:pesquisar', { produto }))
    } catch (falha) {
      setCotacao(undefined)
      setErro(mensagemDeErro(falha))
    } finally {
      setPesquisando(false)
    }
  }

  return { cotacao, erro, pesquisando, cotar }
}
