import type { IpcMain, IpcMainInvokeEvent } from 'electron'
import { z } from 'zod'
import { canais, type EntradaValidada, type NomeCanal, type Resultado, type Saida } from '../../shared/ipc'

export type Handlers = {
  [C in NomeCanal]: (entrada: EntradaValidada<C>) => Saida<C> | Promise<Saida<C>>
}

// Erro com mensagem pensada para o usuário; qualquer outro erro vira mensagem genérica
// para não vazar caminhos ou detalhes internos (SQLite, Ollama) para o renderer.
export class ErroParaUsuario extends Error {}

const ERRO_INESPERADO = 'Erro inesperado. Veja o log do aplicativo.'

function ehCanal(canal: string): canal is NomeCanal {
  return Object.hasOwn(canais, canal)
}

function falha(erro: string): Resultado<never> {
  return { ok: false, erro }
}

export function criarDespachante(handlers: Handlers) {
  return async function despachar(canal: string, entrada: unknown): Promise<Resultado<unknown>> {
    if (!ehCanal(canal)) return falha(`Canal desconhecido: ${canal}`)

    const contrato = canais[canal]
    const entradaValidada = contrato.entrada.safeParse(entrada)
    if (!entradaValidada.success) return falha(`Entrada inválida: ${z.prettifyError(entradaValidada.error)}`)

    try {
      const handler = handlers[canal] as (entrada: unknown) => unknown
      const saida = contrato.saida.safeParse(await handler(entradaValidada.data))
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

export function registrarHandlers(
  ipcMain: Pick<IpcMain, 'handle'>,
  handlers: Handlers,
  origemPermitida: (url: string) => boolean,
): void {
  const despachar = criarDespachante(handlers)
  for (const canal of Object.keys(canais)) {
    ipcMain.handle(canal, (evento: Pick<IpcMainInvokeEvent, 'senderFrame'>, entrada: unknown) => {
      if (!origemPermitida(evento.senderFrame?.url ?? '')) return falha('Origem não autorizada')
      return despachar(canal, entrada)
    })
  }
}
