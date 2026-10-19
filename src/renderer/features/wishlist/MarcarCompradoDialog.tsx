import { useState, type FormEvent } from 'react'
import type { Entrada } from '../../../shared/ipc'
import type { ItemComCotacao } from '../../../shared/schemas/wishlist'
import { mensagemDeErro } from '../../app/api'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import layout from '../../ui/layout.module.css'
import { MensagemErro } from '../../ui/Mensagem'
import { CamposDaCompra, useCamposDaCompra } from './CamposDaCompra'

interface MarcarCompradoDialogProps {
  item: ItemComCotacao
  onComprar: (compra: Entrada<'wishlist:comprar'>) => Promise<unknown>
  onCancelar: () => void
}

// Comprei (T-22): pergunta à vista ou parcelado (CLAUDE.md) e grava o parcelado (à vista = 1×, D7).
// O valor começa pela mediana da última cotação; use `key` para reiniciar ao trocar de item.
export function MarcarCompradoDialog({ item: { item, ultimaCotacao }, onComprar, onCancelar }: MarcarCompradoDialogProps) {
  const campos = useCamposDaCompra(ultimaCotacao)
  const [erroValor, setErroValor] = useState<string>()
  const [erro, setErro] = useState<string>()
  const [salvando, setSalvando] = useState(false)

  async function confirmar(evento: FormEvent) {
    evento.preventDefault()
    setErro(undefined)
    const { valorTotal, numParcelas, data } = campos
    if (valorTotal === null) {
      setErroValor('Informe um valor como 3.000,00')
      return
    }
    setErroValor(undefined)
    setSalvando(true)
    try {
      await onComprar({ id: item.id, valorTotal, numParcelas, dataPrimeiraParcela: data })
    } catch (falha) {
      setErro(mensagemDeErro(falha))
      setSalvando(false)
    }
  }

  return (
    <Card titulo={`Comprei “${item.item}”`} tom="menta">
      <form className={layout.formulario} onSubmit={confirmar}>
        <CamposDaCompra campos={campos} erroValor={erroValor} />
        <p className={layout.nota}>
          {campos.parcelado ? 'Entra nos parcelados' : 'Entra nos parcelados como 1×, no mês da compra'}, e o item sai dos desejados.
        </p>
        <MensagemErro texto={erro} />
        <div className={layout.acoes}>
          <Button type="submit" disabled={salvando}>
            Confirmar compra
          </Button>
          <Button variante="discreto" onClick={onCancelar}>
            Cancelar
          </Button>
        </div>
      </form>
    </Card>
  )
}
