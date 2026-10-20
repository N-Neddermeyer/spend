import { ESCALA_PONTOS_BASE } from '../shared/schemas/impostos'

// Percentuais digitados (taxa do CDI, % do CDI, limite) ficam em pontos-base: 14,9% = 1490.
const PERCENTUAL = /^\d{1,3}(,\d{1,2})?$/

export function parsePercentual(texto: string): number {
  const limpo = texto.trim().replace(/\s*%$/, '')
  if (!PERCENTUAL.test(limpo)) throw new Error(`Percentual inválido: "${texto}"`)
  const [inteiro = '0', decimal = ''] = limpo.split(',')
  return Number(inteiro) * 100 + Number(decimal.padEnd(2, '0'))
}

const FORMATO = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

// "14,9%"; sem o "%" é o texto que volta para o campo e que parsePercentual aceita.
export function formatarPontosBase(pontosBase: number, comSimbolo = true): string {
  if (!Number.isInteger(pontosBase)) throw new Error(`Pontos-base devem ser inteiros: ${pontosBase}`)
  const texto = FORMATO.format(pontosBase / (ESCALA_PONTOS_BASE / 100))
  return comSimbolo ? `${texto}%` : texto
}
