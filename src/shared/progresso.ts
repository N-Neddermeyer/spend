// Progresso da cotação do item (T-21), enviado pelo main durante o `wishlist:cotar`.
// Sem zod: o preload (sandbox) também importa este arquivo.
export const CANAL_PROGRESSO = 'cotacao:progresso'
export const ETAPAS_DA_COTACAO = ['buscando', 'conferindo', 'salvando'] as const
export type EtapaDaCotacao = (typeof ETAPAS_DA_COTACAO)[number]

export function ehEtapaDaCotacao(valor: unknown): valor is EtapaDaCotacao {
  return (ETAPAS_DA_COTACAO as readonly unknown[]).includes(valor)
}
