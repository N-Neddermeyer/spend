import { useEffect, useState } from 'react'
import { mensagemDeErro } from './api'

// Carrega dados do main e recarrega após alterações. `carregar` deve ser estável
// (useCallback): quando muda, a carga é refeita e respostas antigas são descartadas.
export function useCarregar<T>(carregar: () => Promise<T>) {
  const [versao, setVersao] = useState(0)
  const [dados, setDados] = useState<T>()
  const [erro, setErro] = useState<string>()

  useEffect(() => {
    let atual = true
    carregar()
      .then((novos) => {
        if (!atual) return
        setDados(novos)
        setErro(undefined)
      })
      .catch((falha: unknown) => atual && setErro(mensagemDeErro(falha)))
    return () => {
      atual = false
    }
  }, [carregar, versao])

  async function alterar<R>(acao: Promise<R>): Promise<R> {
    const resultado = await acao
    setVersao((anterior) => anterior + 1)
    return resultado
  }

  return { dados, erro, alterar }
}
