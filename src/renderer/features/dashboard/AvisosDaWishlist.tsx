import { ShoppingBag } from 'lucide-react'
import { useCallback } from 'react'
import { chamar } from '../../app/api'
import { useCarregar } from '../../app/useCarregar'
import { Card } from '../../ui/Card'
import layout from '../../ui/layout.module.css'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import { itensDefasados, textoDaQueda } from '../wishlist/textos'
import estilos from './DashboardPage.module.css'

// Ao abrir o app (T-25, D44): só avisa; a re-cotação roda pelo botão na Wishlist.
export function AvisosDaWishlist() {
  const carregar = useCallback(() => chamar('wishlist:listar', { status: 'desejado' }), [])
  const { dados, erro } = useCarregar(carregar)
  const defasados = (dados ?? []).filter(({ defasada }) => defasada).map(({ item }) => item.item)
  const quedas = (dados ?? []).flatMap(({ item, queda }) => (queda ? [{ id: item.id, nome: item.item, queda }] : []))
  if (!erro && defasados.length === 0 && quedas.length === 0) return null

  return (
    <div className={estilos.bloco}>
      <Card titulo="Wishlist" tom="violeta" icone={ShoppingBag}>
        <div className={layout.formulario}>
          <MensagemErro texto={erro} />
          {quedas.map(({ id, nome, queda }) => (
            <Aviso key={id}>
              Preço de “{nome}” {textoDaQueda(queda)}.
            </Aviso>
          ))}
          {defasados.length > 0 && <Aviso>{itensDefasados(defasados)} Use “Re-cotar agora” na Wishlist.</Aviso>}
        </div>
      </Card>
    </div>
  )
}
