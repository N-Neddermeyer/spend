export type Competencia = `${number}-${number}`

const FORMATO_COMPETENCIA = /^\d{4}-(0[1-9]|1[0-2])$/
const FORMATO_DATA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

export function ehCompetencia(valor: string): valor is Competencia {
  return FORMATO_COMPETENCIA.test(valor)
}

export function exigirCompetencia(valor: string): asserts valor is Competencia {
  if (!ehCompetencia(valor)) throw new Error(`Competência inválida (esperado YYYY-MM): "${valor}"`)
}

function ehDataExistente(dataIso: string): boolean {
  if (!FORMATO_DATA.test(dataIso)) return false
  const [ano, mes, dia] = dataIso.split('-').map(Number) as [number, number, number]
  const data = new Date(Date.UTC(ano, mes - 1, dia))
  return data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia
}

export function competenciaDe(dataIso: string): Competencia {
  if (!ehDataExistente(dataIso)) throw new Error(`Data inválida (esperado YYYY-MM-DD): "${dataIso}"`)
  return dataIso.slice(0, 7) as Competencia
}

function paraIndiceMensal(competencia: Competencia): number {
  const [ano, mes] = competencia.split('-').map(Number) as [number, number]
  return ano * 12 + (mes - 1)
}

export function somarMeses(competencia: string, meses: number): Competencia {
  exigirCompetencia(competencia)
  if (!Number.isInteger(meses)) throw new Error(`Quantidade de meses inválida: ${meses}`)

  const indice = paraIndiceMensal(competencia) + meses
  const ano = Math.floor(indice / 12)
  const mes = (indice % 12) + 1
  return `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}` as Competencia
}

const FORMATO_MES = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export function formatarData(dataIso: string): string {
  competenciaDe(dataIso)
  const [ano, mes, dia] = dataIso.split('-')
  return `${dia}/${mes}/${ano}`
}

export function formatarCompetencia(competencia: string): string {
  exigirCompetencia(competencia)
  const [ano, mes] = competencia.split('-').map(Number) as [number, number]
  return FORMATO_MES.format(new Date(Date.UTC(ano, mes - 1, 1)))
}

const MES_CURTO = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' })

export function formatarCompetenciaCurta(competencia: string): string {
  exigirCompetencia(competencia)
  const [ano, mes] = competencia.split('-').map(Number) as [number, number]
  const nomeDoMes = MES_CURTO.format(new Date(Date.UTC(ano, mes - 1, 1))).replace('.', '')
  return `${nomeDoMes}/${String(ano).slice(-2)}`
}

export function mesesEntre(inicio: string, fim: string): number {
  exigirCompetencia(inicio)
  exigirCompetencia(fim)
  return paraIndiceMensal(fim) - paraIndiceMensal(inicio)
}
