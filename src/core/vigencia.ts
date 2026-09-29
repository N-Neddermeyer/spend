import { competenciaDe, exigirCompetencia } from './competencia'

export interface ComVigencia {
  vigenteDesde: string
}

export function valorVigente<T extends ComVigencia>(historico: readonly T[], competencia: string): T | undefined {
  exigirCompetencia(competencia)

  let vigente: T | undefined
  for (const registro of historico) {
    if (competenciaDe(registro.vigenteDesde) > competencia) continue
    if (vigente && registro.vigenteDesde <= vigente.vigenteDesde) continue
    vigente = registro
  }
  return vigente
}
