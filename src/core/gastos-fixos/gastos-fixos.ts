import type { GastoFixo } from '../../shared/schemas/gastos-fixos'
import { somar, type Centavos } from '../money'

type GastoParaTotal = Pick<GastoFixo, 'valor' | 'ativo'>

export function totalMensalGastosFixos(gastos: readonly GastoParaTotal[]): Centavos {
  return somar(...gastos.filter((gasto) => gasto.ativo).map((gasto) => gasto.valor))
}
