import { useRef, useState } from 'react'
import type { EtapaDaCotacao } from '../../../shared/progresso'
import type { Cotacao } from '../../../shared/schemas/cotacao'
import type { CotacaoSalva, ItemWishlist } from '../../../shared/schemas/wishlist'
import { mensagemDeErro, ouvirProgresso } from '../../app/api'
import type { FaseDoFluxo } from './fluxo'

export interface FluxoDeCotacao {
  item: ItemWishlist
  fase: FaseDoFluxo
  faseDoErro?: EtapaDaCotacao
  cotacao?: Cotacao
  salva?: CotacaoSalva | null
  erro?: string
}

type Cotar = (id: number) => Promise<{ cotacao: Cotacao; salva: CotacaoSalva | null }>

// Cotação do item (T-21): acompanha as etapas que o main avisa até o resultado.
export function useCotacaoDoItem(cotar: Cotar, aoConcluir: (cotacao: Cotacao) => void) {
  const [fluxo, setFluxo] = useState<FluxoDeCotacao>()
  // Fechar o card descarta o que chegar depois daquela cotação.
  const geracao = useRef(0)
  const emAndamento = fluxo?.fase === 'buscando' || fluxo?.fase === 'conferindo' || fluxo?.fase === 'salvando'

  async function iniciar(item: ItemWishlist) {
    geracao.current += 1
    const minha = geracao.current
    const atual = () => geracao.current === minha
    let etapa: EtapaDaCotacao = 'buscando'
    setFluxo({ item, fase: etapa })
    const parar = ouvirProgresso((nova) => {
      if (!atual()) return
      etapa = nova
      setFluxo((anterior) => (anterior && anterior.item.id === item.id ? { ...anterior, fase: nova } : anterior))
    })
    try {
      const { cotacao, salva } = await cotar(item.id)
      if (!atual()) return
      setFluxo({ item, fase: 'pronto', cotacao, salva })
      aoConcluir(cotacao)
    } catch (falha) {
      if (atual()) setFluxo({ item, fase: 'erro', faseDoErro: etapa, erro: mensagemDeErro(falha) })
    } finally {
      parar()
    }
  }

  return {
    fluxo,
    emAndamento,
    iniciar,
    fechar: () => {
      geracao.current += 1
      setFluxo(undefined)
    },
  }
}

export type CotacaoDoItem = ReturnType<typeof useCotacaoDoItem>
