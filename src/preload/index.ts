import { contextBridge, ipcRenderer } from 'electron'
import type { ApiSpend } from '../shared/ipc'

// Import só de tipo: o preload roda em sandbox e não pode carregar o zod.
// A validação dos canais e das entradas acontece no main (main/ipc).
const api: ApiSpend = {
  invocar: (canal, entrada) => ipcRenderer.invoke(canal, entrada),
}

contextBridge.exposeInMainWorld('api', api)
