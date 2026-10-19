import { useState } from 'react'
import { formatarParaEdicao, parseReais } from '../../../core/money'
import { PARCELAS_MAXIMAS } from '../../../shared/schemas/parcelados'
import { condicoesDaCompraSchema, type CondicoesDaCompra } from '../../../shared/schemas/simulacao'
import type { CotacaoSalva } from '../../../shared/schemas/wishlist'
import { hoje } from '../../app/datas'
import { Input } from '../../ui/Input'
import layout from '../../ui/layout.module.css'
import { Select } from '../../ui/Select'
import { PreviaDasParcelas } from '../parcelados/PreviaDasParcelas'

type Pagamento = 'avista' | 'parcelado'

function lerValor(valor: string): number | null {
  try {
    return parseReais(valor)
  } catch {
    return null
  }
}

// Estado dos campos da compra, comum ao "Comprei" (T-22) e ao "Posso comprar?" (T-23).
// O valor começa pela mediana da última cotação; use `key` para reiniciar ao trocar de item.
export function useCamposDaCompra(ultimaCotacao: CotacaoSalva | null) {
  const [pagamento, setPagamento] = useState<Pagamento>('avista')
  const [valor, setValor] = useState(ultimaCotacao ? formatarParaEdicao(ultimaCotacao.mediana) : '')
  const [parcelas, setParcelas] = useState('')
  const [data, setData] = useState(hoje)
  const parcelado = pagamento === 'parcelado'
  const valorTotal = lerValor(valor)
  const numParcelas = parcelado ? Number(parcelas) : 1
  const lidas = valorTotal === null ? null : condicoesDaCompraSchema.safeParse({ valorTotal, numParcelas, dataPrimeiraParcela: data })
  // À vista = 1× (D7); parcelado pede ao menos 2 parcelas, como o campo.
  const condicoes: CondicoesDaCompra | null = lidas?.success && (!parcelado || numParcelas >= 2) ? lidas.data : null

  return {
    pagamento,
    setPagamento,
    valor,
    setValor,
    parcelas,
    setParcelas,
    data,
    setData,
    parcelado,
    // Valor lido (null se não for um valor em reais) e parcelas como digitadas.
    valorTotal,
    numParcelas,
    // Condições completas e válidas, ou null enquanto faltar algo.
    condicoes,
    ultimaCotacao,
  }
}

export type EstadoDaCompra = ReturnType<typeof useCamposDaCompra>

export function CamposDaCompra({ campos, erroValor }: { campos: EstadoDaCompra; erroValor?: string }) {
  const { pagamento, valor, parcelas, data, parcelado, ultimaCotacao } = campos
  return (
    <>
      <Select rotulo="Pagamento" value={pagamento} onChange={(evento) => campos.setPagamento(evento.target.value as Pagamento)}>
        <option value="avista">À vista</option>
        <option value="parcelado">Parcelado</option>
      </Select>
      <div className={parcelado ? layout.linha : undefined}>
        <Input
          rotulo="Valor total (R$)"
          inputMode="decimal"
          placeholder="3.000,00"
          value={valor}
          onChange={(evento) => campos.setValor(evento.target.value)}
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
            onChange={(evento) => campos.setParcelas(evento.target.value)}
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
        onChange={(evento) => campos.setData(evento.target.value)}
        required
      />
      {parcelado && <PreviaDasParcelas valor={valor} parcelas={parcelas} />}
    </>
  )
}
