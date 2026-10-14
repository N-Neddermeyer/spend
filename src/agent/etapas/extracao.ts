import { z } from 'zod'
import type { Oferta } from '../../shared/schemas/cotacao'
import type { ClienteOllama } from '../ollama'
import prompt from '../prompts/extracao.md?raw'

// Uma chamada por cotação: mais ofertas que isso alongam o prompt sem mudar a média (a busca
// já vem ordenada por relevância).
export const MAXIMO_DE_CANDIDATAS = 40

// Sem o preço: o modelo não julga preço, e nos testes reais (T-20) o preço na lista o fez
// errar índices e aceitar capacidade diferente.
function listaDeOfertas(ofertas: Oferta[]): string {
  return ofertas.map(({ titulo, loja }, indice) => `${indice}. ${titulo} | ${loja}`).join('\n')
}

// Etapa 4 (T-20): o modelo só aponta quais ofertas valem para a especificação, pelo número;
// preço, loja e título continuam os da busca. Número fora da lista conta como JSON inválido.
export async function conferirOfertas(cliente: ClienteOllama, especificacao: string, ofertas: Oferta[]): Promise<Oferta[]> {
  const candidatas = ofertas.slice(0, MAXIMO_DE_CANDIDATAS)
  if (candidatas.length === 0) return []
  const respostaSchema = z.object({ v: z.array(z.number().int().min(0).max(candidatas.length - 1)) })
  const { v } = await cliente.conversarJson(
    [
      { role: 'system', content: prompt },
      { role: 'user', content: `Search: ${especificacao}\nOffers:\n${listaDeOfertas(candidatas)}` },
    ],
    respostaSchema,
  )
  return [...new Set(v)].sort((a, b) => a - b).flatMap((indice) => candidatas[indice] ?? [])
}
