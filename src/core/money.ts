export type Centavos = number

const FORMATO_BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const COM_MILHAR = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/
const SEM_MILHAR = /^\d+(,\d{1,2})?$/

export function ehCentavos(valor: unknown): valor is Centavos {
  return Number.isSafeInteger(valor)
}

function exigirCentavos(valor: number): void {
  if (!ehCentavos(valor)) throw new Error(`Valor monetário deve ser inteiro em centavos: ${valor}`)
}

export function parseReais(texto: string): Centavos {
  const limpo = texto.trim().replace(/^R\$\s*/i, '')
  if (!COM_MILHAR.test(limpo) && !SEM_MILHAR.test(limpo)) throw new Error(`Valor inválido: "${texto}"`)

  const [inteiro = '0', decimal = ''] = limpo.replace(/\./g, '').split(',')
  const centavos = Number(inteiro) * 100 + Number(decimal.padEnd(2, '0'))
  exigirCentavos(centavos)
  return centavos
}

export function formatarReais(valor: Centavos): string {
  exigirCentavos(valor)
  return FORMATO_BRL.format(valor / 100)
}

const FORMATO_EDITAVEL = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// Sem "R$": é o texto que volta para um campo de valor e que parseReais aceita.
export function formatarParaEdicao(valor: Centavos): string {
  exigirCentavos(valor)
  return FORMATO_EDITAVEL.format(valor / 100)
}

const FORMATO_PERCENTUAL = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 })

// Só para exibição (a divisão gera fração); sem total positivo não há percentual.
export function formatarPercentual(parte: Centavos, total: Centavos): string | null {
  exigirCentavos(parte)
  exigirCentavos(total)
  if (total <= 0) return null
  return FORMATO_PERCENTUAL.format(parte / total)
}

export function somar(...valores: Centavos[]): Centavos {
  valores.forEach(exigirCentavos)
  return valores.reduce((total, valor) => total + valor, 0)
}

// Arredondamento comercial (meio para cima), o usado em folha de pagamento.
// Opera só com inteiros: quem chama monta numerador e denominador em escala fixa.
export function dividirArredondando(numerador: number, denominador: number): Centavos {
  if (!Number.isSafeInteger(numerador) || numerador < 0) throw new Error(`Numerador inválido: ${numerador}`)
  if (!Number.isSafeInteger(denominador) || denominador < 1) throw new Error(`Denominador inválido: ${denominador}`)
  const quociente = Math.floor(numerador / denominador)
  const resto = numerador - quociente * denominador
  return resto * 2 >= denominador ? quociente + 1 : quociente
}

// O resto vai inteiro para a primeira parte, como lojas e cartões fazem na 1ª parcela.
export function dividir(total: Centavos, partes: number): Centavos[] {
  exigirCentavos(total)
  if (total < 0) throw new Error('Não é possível dividir valor negativo')
  if (!Number.isInteger(partes) || partes < 1) throw new Error(`Número de partes inválido: ${partes}`)

  const base = Math.floor(total / partes)
  const resto = total - base * partes
  return Array.from({ length: partes }, (_, indice) => (indice === 0 ? base + resto : base))
}
