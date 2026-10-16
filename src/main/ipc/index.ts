import type { IpcMain, IpcMainInvokeEvent } from 'electron'
import { z } from 'zod'
import { canais, type EntradaValidada, type NomeCanal, type Resultado, type Saida } from '../../shared/ipc'
import { CANAL_PROGRESSO, type EtapaDaCotacao } from '../../shared/progresso'
import { ErroParaUsuario } from '../erros'

// O que o handler pode fazer além de responder: avisar a janela que chamou (T-21).
export interface ContextoIpc {
  avisarProgresso(etapa: EtapaDaCotacao): void
}

export type Handlers = {
  // O contexto é opcional para quem não precisa dele (e para os testes chamarem só com a entrada).
  [C in NomeCanal]: (entrada: EntradaValidada<C>, contexto?: ContextoIpc) => Saida<C> | Promise<Saida<C>>
}

export const SEM_PROGRESSO: ContextoIpc = { avisarProgresso: () => undefined }

const ERRO_INESPERADO = 'Erro inesperado. Veja o log do aplicativo.'

function ehCanal(canal: string): canal is NomeCanal {
  return Object.hasOwn(canais, canal)
}

function falha(erro: string): Resultado<never> {
  return { ok: false, erro }
}

export function criarDespachante(handlers: Handlers) {
  return async function despachar(canal: string, entrada: unknown, contexto: ContextoIpc = SEM_PROGRESSO): Promise<Resultado<unknown>> {
    if (!ehCanal(canal)) return falha(`Canal desconhecido: ${canal}`)

    const contrato = canais[canal]
    const entradaValidada = contrato.entrada.safeParse(entrada)
    if (!entradaValidada.success) return falha(`Entrada inválida: ${z.prettifyError(entradaValidada.error)}`)

    try {
      const handler = handlers[canal] as (entrada: unknown, contexto: ContextoIpc) => unknown
      const saida = contrato.saida.safeParse(await handler(entradaValidada.data, contexto))
      if (!saida.success) {
        console.error(`[ipc] saída fora do contrato em ${canal}:`, saida.error)
        return falha(ERRO_INESPERADO)
      }
      return { ok: true, dados: saida.data }
    } catch (erro) {
      if (erro instanceof ErroParaUsuario) return falha(erro.message)
      console.error(`[ipc] erro em ${canal}:`, erro)
      return falha(ERRO_INESPERADO)
    }
  }
}

type EventoIpc = Pick<IpcMainInvokeEvent, 'senderFrame' | 'sender'>

// O progresso volta só para a janela que fez o pedido, e não quebra se ela já fechou.
function contextoDo(evento: EventoIpc): ContextoIpc {
  return {
    avisarProgresso: (etapa) => {
      if (!evento.sender.isDestroyed()) evento.sender.send(CANAL_PROGRESSO, etapa)
    },
  }
}

export function registrarHandlers(
  ipcMain: Pick<IpcMain, 'handle'>,
  handlers: Handlers,
  origemPermitida: (url: string) => boolean,
): void {
  const despachar = criarDespachante(handlers)
  for (const canal of Object.keys(canais)) {
    ipcMain.handle(canal, (evento: EventoIpc, entrada: unknown) => {
      if (!origemPermitida(evento.senderFrame?.url ?? '')) return falha('Origem não autorizada')
      return despachar(canal, entrada, contextoDo(evento))
    })
  }
}
