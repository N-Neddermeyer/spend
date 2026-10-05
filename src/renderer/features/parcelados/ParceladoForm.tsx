import { useState, type FormEvent } from 'react'
import { dividir, formatarParaEdicao, parseReais } from '../../../core/money'
import type { Entrada } from '../../../shared/ipc'
import type { Parcelado } from '../../../shared/schemas/parcelados'
import { mensagemDeErro } from '../../app/api'
import { Button } from '../../ui/Button'
import { Input } from '../../ui/Input'
import { MensagemErro } from '../../ui/Mensagem'
import { Money } from '../../ui/Money'
import layout from '../../ui/layout.module.css'

interface ParceladoFormProps {
  parcelado?: Parcelado
  onSalvar: (parcelado: Entrada<'parcelados:salvar'>) => Promise<unknown>
  onCancelar?: () => void
}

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

// Um único formulário: sem `parcelado` cria, com `parcelado` edita (use `key` para reiniciar).
export function ParceladoForm({ parcelado, onSalvar, onCancelar }: ParceladoFormProps) {
  const [descricao, setDescricao] = useState(parcelado?.descricao ?? '')
  const [valor, setValor] = useState(parcelado ? formatarParaEdicao(parcelado.valorTotal) : '')
  const [parcelas, setParcelas] = useState(String(parcelado?.numParcelas ?? ''))
  const [primeiraParcela, setPrimeiraParcela] = useState(parcelado?.dataPrimeiraParcela ?? '')
  const [erroValor, setErroValor] = useState<string>()
  const [erro, setErro] = useState<string>()
  const previa = previaDasParcelas(valor, parcelas)

  async function salvar(evento: FormEvent) {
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
    try {
      await onSalvar({
        id: parcelado?.id,
        descricao,
        valorTotal,
        numParcelas: Number(parcelas),
        dataPrimeiraParcela: primeiraParcela,
        origemWishlistId: parcelado?.origemWishlistId ?? null,
        quitadoEm: parcelado?.quitadoEm ?? null,
      })
      if (parcelado) return onCancelar?.()
      setDescricao('')
      setValor('')
      setParcelas('')
      setPrimeiraParcela('')
    } catch (falha) {
      setErro(mensagemDeErro(falha))
    }
  }

  return (
    <form className={layout.formulario} onSubmit={salvar}>
      <Input
        rotulo="Descrição"
        value={descricao}
        onChange={(evento) => setDescricao(evento.target.value)}
        required
        maxLength={80}
      />
      <div className={layout.linha}>
        <Input
          rotulo="Valor total (R$)"
          inputMode="decimal"
          placeholder="3.000,00"
          value={valor}
          onChange={(evento) => setValor(evento.target.value)}
          erro={erroValor}
          required
        />
        <Input
          rotulo="Parcelas"
          type="number"
          min={1}
          max={120}
          value={parcelas}
          onChange={(evento) => setParcelas(evento.target.value)}
          required
        />
      </div>
      <Input
        rotulo="Data da 1ª parcela"
        type="date"
        value={primeiraParcela}
        onChange={(evento) => setPrimeiraParcela(evento.target.value)}
        required
      />
      {previa && (
        <p className={layout.nota}>
          {previa.length}× de <Money centavos={previa.at(-1) ?? 0} />
          {previa[0] !== previa.at(-1) && (
            <>
              {' '}
              (1ª de <Money centavos={previa[0] ?? 0} />)
            </>
          )}
        </p>
      )}
      {parcelado?.quitadoEm && <p className={layout.nota}>Quitado; a quitação é mantida ao salvar.</p>}
      <MensagemErro texto={erro} />
      <div className={layout.acoes}>
        <Button type="submit">{parcelado ? 'Salvar alterações' : 'Adicionar'}</Button>
        {onCancelar && (
          <Button variante="discreto" onClick={onCancelar}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  )
}
