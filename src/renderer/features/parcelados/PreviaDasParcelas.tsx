import { dividir, parseReais } from '../../../core/money'
import { Money } from '../../ui/Money'
import layout from '../../ui/layout.module.css'

function previaDasParcelas(valor: string, parcelas: string): number[] | null {
  try {
    const quantidade = Number(parcelas)
    const centavos = parseReais(valor)
    if (!Number.isInteger(quantidade) || quantidade < 1 || centavos < quantidade) return null
    return dividir(centavos, quantidade)
  } catch {
    return null
  }
}

// "10× de R$ 359,00 (1ª de R$ 359,08)" enquanto o usuário digita valor e parcelas.
export function PreviaDasParcelas({ valor, parcelas }: { valor: string; parcelas: string }) {
  const previa = previaDasParcelas(valor, parcelas)
  if (!previa) return null
  return (
    <p className={layout.nota}>
      {previa.length}× de <Money centavos={previa.at(-1) ?? 0} />
      {previa[0] !== previa.at(-1) && (
        <>
          {' '}
          (1ª de <Money centavos={previa[0] ?? 0} />)
        </>
      )}
    </p>
  )
}
