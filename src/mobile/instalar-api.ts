import type { ApiSpend } from '../shared/ipc'

// No celular não há main nem preload: o `window.api` é montado aqui (D48).
// Por enquanto todo canal responde com erro; o banco do celular chega na T-29.
const api: ApiSpend = {
  invocar: async (canal) => ({ ok: false, erro: `Ainda não disponível no celular: ${canal}` }),
  aoProgresso: () => () => undefined,
}

window.api = api
