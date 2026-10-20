import { useState } from 'react'
import type { EtapaDaCotacao } from '../../../shared/progresso'
import type { ResultadoRecotacao } from '../../../shared/schemas/wishlist'
import { mensagemDeErro, ouvirProgresso } from '../../app/api'

type Recotar = () => Promise<ResultadoRecotacao>
// Antes da 1ª etapa o main confere se o Ollama responde (até 10 s).
export type FaseDaRecotacao = 'verificando' | EtapaDaCotacao

// "Re-cotar agora" (T-25): só com clique; acompanha a etapa do item em cotação.
export function useRecotacao(recotar: Recotar) {
  const [etapa, setEtapa] = useState<FaseDaRecotacao>()
  const [resultado, setResultado] = useState<ResultadoRecotacao>()
  const [erro, setErro] = useState<string>()

  async function iniciar() {
    setResultado(undefined)
    setErro(undefined)
    setEtapa('verificando')
    const parar = ouvirProgresso(setEtapa)
    try {
      setResultado(await recotar())
    } catch (falha) {
      setErro(mensagemDeErro(falha))
    } finally {
      parar()
      setEtapa(undefined)
    }
  }

  return {
    emAndamento: etapa !== undefined,
    etapa,
    resultado,
    erro,
    iniciar,
    fechar: () => {
      setResultado(undefined)
      setErro(undefined)
    },
  }
}

export type Recotacao = ReturnType<typeof useRecotacao>
