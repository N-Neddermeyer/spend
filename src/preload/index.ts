import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { ApiSpend } from '../shared/ipc'
import { CANAL_PROGRESSO, ehEtapaDaCotacao } from '../shared/progresso'

// Import só de tipo do contrato: o preload roda em sandbox e não pode carregar o zod.
// A validação dos canais e das entradas acontece no main (main/ipc).
const api: ApiSpend = {
  invocar: (canal, entrada) => ipcRenderer.invoke(canal, entrada),
  // Só a etapa chega à tela, nunca o evento do Electron.
  aoProgresso: (ouvinte) => {
    const repassar = (_evento: IpcRendererEvent, etapa: unknown) => {
      if (ehEtapaDaCotacao(etapa)) ouvinte(etapa)
    }
    ipcRenderer.on(CANAL_PROGRESSO, repassar)
    return () => {
      ipcRenderer.removeListener(CANAL_PROGRESSO, repassar)
    }
  },
}

contextBridge.exposeInMainWorld('api', api)
