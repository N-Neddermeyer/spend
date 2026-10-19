import { useState, type FormEvent } from 'react'
import { formatarParaEdicao, parseReais } from '../../../core/money'
import type { Entrada } from '../../../shared/ipc'
import { PARCELAS_MAXIMAS } from '../../../shared/schemas/parcelados'
import type { ItemComCotacao } from '../../../shared/schemas/wishlist'
import { mensagemDeErro } from '../../app/api'
import { hoje } from '../../app/datas'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Input } from '../../ui/Input'
import layout from '../../ui/layout.module.css'
import { MensagemErro } from '../../ui/Mensagem'
import { Select } from '../../ui/Select'
import { PreviaDasParcelas } from '../parcelados/PreviaDasParcelas'

type Pagamento = 'avista' | 'parcelado'

interface MarcarCompradoDialogProps {
  item: ItemComCotacao
  onComprar: (compra: Entrada<'wishlist:comprar'>) => Promise<unknown>
  onCancelar: () => void
}

// Comprei (T-22): pergunta à vista ou parcelado (CLAUDE.md) e grava o parcelado (à vista = 1×, D7).
// O valor começa pela mediana da última cotação; use `key` para reiniciar ao trocar de item.
export function MarcarCompradoDialog({ item: { item, ultimaCotacao }, onComprar, onCancelar }: MarcarCompradoDialogProps) {
  const [pagamento, setPagamento] = useState<Pagamento>('avista')
  const [valor, setValor] = useState(ultimaCotacao ? formatarParaEdicao(ultimaCotacao.mediana) : '')
  const [parcelas, setParcelas] = useState('')
  const [data, setData] = useState(hoje)
  const [erroValor, setErroValor] = useState<string>()
  const [erro, setErro] = useState<string>()
  const [salvando, setSalvando] = useState(false)
  const parcelado = pagamento === 'parcelado'

  async function confirmar(evento: FormEvent) {
    evento.preventDefault()
    setErro(undefined)
    let valorTotal: number
    try {
      valorTotal = parseReais(valor)
      setErroValor(undefined)
    } catch {
      setErroValor('Informe um valor como 3.000,00')
      return
    }
    setSalvando(true)
    try {
      await onComprar({ id: item.id, valorTotal, numParcelas: parcelado ? Number(parcelas) : 1, dataPrimeiraParcela: data })
    } catch (falha) {
      setErro(mensagemDeErro(falha))
      setSalvando(false)
    }
  }

  return (
    <Card titulo={`Comprei “${item.item}”`} tom="menta">
      <form className={layout.formulario} onSubmit={confirmar}>
        <Select rotulo="Pagamento" value={pagamento} onChange={(evento) => setPagamento(evento.target.value as Pagamento)}>
          <option value="avista">À vista</option>
          <option value="parcelado">Parcelado</option>
        </Select>
        <div className={parcelado ? layout.linha : undefined}>
          <Input
            rotulo="Valor total (R$)"
            inputMode="decimal"
            placeholder="3.000,00"
            value={valor}
            onChange={(evento) => setValor(evento.target.value)}
            erro={erroValor}
            required
          />
          {parcelado && (
            <Input
              rotulo="Parcelas"
              type="number"
              min={2}
              max={PARCELAS_MAXIMAS}
              value={parcelas}
              onChange={(evento) => setParcelas(evento.target.value)}
              required
            />
          )}
        </div>
        {ultimaCotacao && (
          <p className={layout.nota}>
            Sugestão: mediana da última cotação ({new Date(ultimaCotacao.consultadoEm).toLocaleDateString('pt-BR')}).
          </p>
        )}
        <Input
          rotulo={parcelado ? 'Data da 1ª parcela' : 'Data da compra'}
          type="date"
          value={data}
          onChange={(evento) => setData(evento.target.value)}
          required
        />
        {parcelado && <PreviaDasParcelas valor={valor} parcelas={parcelas} />}
        <p className={layout.nota}>
          {parcelado ? 'Entra nos parcelados' : 'Entra nos parcelados como 1×, no mês da compra'}, e o item sai dos desejados.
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
