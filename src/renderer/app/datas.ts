import { competenciaDe, type Competencia } from '../../core/competencia'

// Data local do computador (não UTC): o dia e o mês "atuais" são os que o usuário vê no relógio.
export function hoje(): string {
  return new Date().toLocaleDateString('sv-SE')
}

export function competenciaDeHoje(): Competencia {
  return competenciaDe(hoje())
}
