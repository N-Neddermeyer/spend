import { useRef, useState } from 'react'
import type { PassoAgente } from '../../../shared/schemas/agente'
import type { ItemWishlist } from '../../../shared/schemas/wishlist'
import { chamar, mensagemDeErro } from '../../app/api'

export interface Turno {
  de: 'assistente' | 'voce'
  texto: string
}

interface Conversa {
  item: ItemWishlist
  conversaId: string | null
  turnos: Turno[]
  // Pergunta à espera de resposta; null quando a busca já foi definida.
  pergunta: string | null
  consulta: string | null
}

// Conversa de desambiguação (D36) com o assistente; quem guarda o histórico e o limite é o main.
// `aoDefinirBusca` recebe o item e a busca definida (o item em mãos ainda tem a especificação antiga).
export function useAssistente(aoDefinirBusca: (item: ItemWishlist, consulta: string) => void) {
  const [conversa, setConversa] = useState<Conversa>()
  const [aguardando, setAguardando] = useState(false)
  const [erro, setErro] = useState<string>()
  // Cada iniciar/fechar abre uma nova geração: resposta que chega de uma conversa já
  // cancelada ou substituída é ignorada (não reabre o painel nem dispara cotação).
  const geracao = useRef(0)

  function aplicar(base: Conversa, passo: PassoAgente, turnosNovos: Turno[]) {
    const turnos = [...base.turnos, ...turnosNovos]
    if (passo.tipo === 'pergunta') {
      setConversa({ ...base, turnos: [...turnos, { de: 'assistente', texto: passo.texto }], pergunta: passo.texto })
      return
    }
    setConversa({ ...base, turnos, pergunta: null, consulta: passo.texto })
    aoDefinirBusca(base.item, passo.texto)
  }

  // Devolve se deu certo; num erro a mensagem aparece e quem chamou mantém o que o usuário digitou.
  async function executar(acao: (atual: () => boolean) => Promise<void>): Promise<boolean> {
    const minha = geracao.current
    const atual = () => geracao.current === minha
    setAguardando(true)
    setErro(undefined)
    try {
      await acao(atual)
      return atual()
    } catch (falha) {
      if (atual()) setErro(mensagemDeErro(falha))
      return false
    } finally {
      if (atual()) setAguardando(false)
    }
  }

  return {
    conversa,
    aguardando,
    erro,
    iniciar: (item: ItemWishlist) => {
      geracao.current += 1
      const base: Conversa = { item, conversaId: null, turnos: [], pergunta: null, consulta: null }
      setConversa(base)
      return executar(async (atual) => {
        const { conversaId, passo } = await chamar('agente:iniciar', { wishlistId: item.id })
        if (atual()) aplicar({ ...base, conversaId }, passo, [])
      })
    },
    // Só registra a resposta depois que o main aceitou: num erro, dá para tentar de novo.
    responder: (resposta: string) =>
      executar(async (atual) => {
        if (!conversa?.conversaId || !conversa.pergunta) return
        const { passo } = await chamar('agente:responder', { conversaId: conversa.conversaId, resposta })
        if (atual()) aplicar(conversa, passo, [{ de: 'voce', texto: resposta }])
      }),
    fechar: () => {
      geracao.current += 1
      setConversa(undefined)
      setErro(undefined)
      setAguardando(false)
    },
  }
}

export type Assistente = ReturnType<typeof useAssistente>
