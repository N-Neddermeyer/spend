import { competenciaDe, type Competencia } from '../../core/competencia'

// Data local do computador (não UTC): o mês "atual" é o que o usuário vê no relógio.
export function competenciaDeHoje(): Competencia {
  return competenciaDe(new Date().toLocaleDateString('sv-SE'))
}
