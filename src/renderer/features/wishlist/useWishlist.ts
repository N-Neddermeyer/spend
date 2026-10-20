import { useCallback, useState } from 'react'
import type { Entrada } from '../../../shared/ipc'
import type { StatusWishlist } from '../../../shared/schemas/wishlist'
import { chamar } from '../../app/api'
import { useCarregar } from '../../app/useCarregar'

export function useWishlist() {
  const [status, setStatus] = useState<StatusWishlist | null>('desejado')
  const carregar = useCallback(() => chamar('wishlist:listar', { status }), [status])
  const { dados, erro, alterar } = useCarregar(carregar)

  return {
    carregado: dados !== undefined,
    itens: dados ?? [],
    status,
    setStatus,
    erro,
    salvar: (item: Entrada<'wishlist:salvar'>) => alterar(chamar('wishlist:salvar', item)),
    excluir: (id: number) => alterar(chamar('wishlist:excluir', { id })),
    // A cotação entra no histórico do item; recarregar mostra a nova "última cotação".
    cotar: (id: number) => alterar(chamar('wishlist:cotar', { id })),
    // O item sai dos desejados e vira parcelado (T-22).
    comprar: (compra: Entrada<'wishlist:comprar'>) => alterar(chamar('wishlist:comprar', compra)),
    // Re-cota os defasados (T-25); recarregar mostra as cotações novas e as quedas.
    recotar: () => alterar(chamar('wishlist:recotar', {})),
  }
}
