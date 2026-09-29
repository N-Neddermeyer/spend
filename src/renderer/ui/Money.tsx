import { formatarReais, type Centavos } from '../../core/money'

interface MoneyProps {
  centavos: Centavos
  className?: string
}

export function Money({ centavos, className }: MoneyProps) {
  return <span className={className}>{formatarReais(centavos)}</span>
}
