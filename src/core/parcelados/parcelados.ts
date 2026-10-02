import type { Parcelado } from '../../shared/schemas/parcelados'
import { competenciaDe, exigirCompetencia, mesesEntre, somarMeses, type Competencia } from '../competencia'
import { dividir, ehCentavos, somar, type Centavos } from '../money'

type DadosDoCronograma = Pick<Parcelado, 'valorTotal' | 'numParcelas' | 'dataPrimeiraParcela'> & {
  quitadoEm?: string | null
}

export interface Parcela {
  numero: number
  competencia: Competencia
  valor: Centavos
  quitacao: boolean
}

function validar({ valorTotal, numParcelas }: DadosDoCronograma): void {
  if (!Number.isInteger(numParcelas) || numParcelas < 1) throw new Error(`Número de parcelas inválido: ${numParcelas}`)
  if (!ehCentavos(valorTotal) || valorTotal < numParcelas)
    throw new Error(`Valor total inválido para ${numParcelas} parcelas: ${valorTotal}`)
}

// Regime de caixa (D1): cada parcela conta na competência do seu vencimento, um mês
// após a outra a partir da primeira. O resto da divisão fica na 1ª parcela.
export function cronogramaOriginal(parcelado: DadosDoCronograma): Parcela[] {
  validar(parcelado)
  const inicio = competenciaDe(parcelado.dataPrimeiraParcela)
  return dividir(parcelado.valorTotal, parcelado.numParcelas).map((valor, indice) => ({
    numero: indice + 1,
    competencia: somarMeses(inicio, indice),
    valor,
    quitacao: false,
  }))
}

// Quitação antecipada (D27): no mês da quitação sai todo o saldo restante numa única
// parcela; depois dela não há mais nada. Os meses anteriores não mudam.
export function cronograma(parcelado: DadosDoCronograma): Parcela[] {
  const original = cronogramaOriginal(parcelado)
  const { quitadoEm } = parcelado
  if (!quitadoEm) return original
  exigirCompetencia(quitadoEm)

  const pagas = original.filter((parcela) => parcela.competencia < quitadoEm)
  const quitadas = original.filter((parcela) => parcela.competencia >= quitadoEm)
  const primeiraQuitada = quitadas[0]
  if (!primeiraQuitada) return original

  const saldo = somar(...quitadas.map((parcela) => parcela.valor))
  return [...pagas, { numero: primeiraQuitada.numero, competencia: quitadoEm as Competencia, valor: saldo, quitacao: true }]
}

export function ultimaCompetencia(parcelado: DadosDoCronograma): Competencia {
  const ultima = cronograma(parcelado).at(-1)
  if (!ultima) throw new Error('Parcelado sem parcelas')
  return ultima.competencia
}

export function parcelaNaCompetencia(parcelado: DadosDoCronograma, competencia: string): Parcela | null {
  exigirCompetencia(competencia)
  return cronograma(parcelado).find((parcela) => parcela.competencia === competencia) ?? null
}

export interface Situacao {
  parcelaAtual: number | null
  parcelasPagas: number
  parcelasRestantes: number
  saldoRestante: Centavos
  encerrado: boolean
}

// Pagas = vencidas antes da competência; restantes incluem a do próprio mês.
// Para "3/10" use parcelaAtual (número da parcela que vence no mês) e numParcelas.
export function situacaoNaCompetencia(parcelado: DadosDoCronograma, competencia: string): Situacao {
  exigirCompetencia(competencia)
  const parcelas = cronograma(parcelado)
  const restantes = parcelas.filter((parcela) => parcela.competencia >= competencia)
  const doMes = parcelas.find((parcela) => parcela.competencia === competencia)
  return {
    parcelaAtual: doMes?.numero ?? null,
    parcelasPagas: parcelas.length - restantes.length,
    parcelasRestantes: restantes.length,
    saldoRestante: somar(...restantes.map((parcela) => parcela.valor)),
    encerrado: mesesEntre(ultimaCompetencia(parcelado), competencia) > 0,
  }
}

export function totalDeParcelasNaCompetencia(parcelados: readonly DadosDoCronograma[], competencia: string): Centavos {
  return somar(...parcelados.map((parcelado) => parcelaNaCompetencia(parcelado, competencia)?.valor ?? 0))
}
