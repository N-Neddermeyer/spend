import { useState, type FormEvent } from 'react'
import { ehCompetencia } from '../../../core/competencia'
import type { Entrada } from '../../../shared/ipc'
import { ITEM_MAXIMO, PRIORIDADES, STATUS_EDITAVEIS, type ItemWishlist, type Prioridade } from '../../../shared/schemas/wishlist'
import { mensagemDeErro } from '../../app/api'
import { Button } from '../../ui/Button'
import { Input } from '../../ui/Input'
import layout from '../../ui/layout.module.css'
import { MensagemErro } from '../../ui/Mensagem'
import { Select } from '../../ui/Select'
import { ROTULO_PRIORIDADE, ROTULO_STATUS } from './rotulos'

type StatusEditavel = (typeof STATUS_EDITAVEIS)[number]

interface ItemWishlistFormProps {
  item?: ItemWishlist
  onSalvar: (item: Entrada<'wishlist:salvar'>) => Promise<unknown>
  onCancelar?: () => void
}

const ehPrioridade = (valor: string): valor is Prioridade => (PRIORIDADES as readonly string[]).includes(valor)
const ehStatusEditavel = (valor: string): valor is StatusEditavel => (STATUS_EDITAVEIS as readonly string[]).includes(valor)

// Um único formulário: sem `item` cria, com `item` edita (use `key` para reiniciar).
export function ItemWishlistForm({ item, onSalvar, onCancelar }: ItemWishlistFormProps) {
  const [nome, setNome] = useState(item?.item ?? '')
  const [prioridade, setPrioridade] = useState<Prioridade>(item?.prioridade ?? 'media')
  const [prazo, setPrazo] = useState(item?.prazoDesejado ?? '')
  const [status, setStatus] = useState<StatusEditavel>(item?.status === 'desistiu' ? 'desistiu' : 'desejado')
  const [erro, setErro] = useState<string>()

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    setErro(undefined)
    try {
      await onSalvar({ id: item?.id, item: nome, prioridade, prazoDesejado: ehCompetencia(prazo) ? prazo : null, status })
      if (item) return onCancelar?.()
      setNome('')
      setPrioridade('media')
      setPrazo('')
    } catch (falha) {
      setErro(mensagemDeErro(falha))
    }
  }

  return (
    <form className={layout.formulario} onSubmit={salvar}>
      <Input
        rotulo="Item"
        placeholder="Ex.: Geladeira Brastemp 400 litros"
        value={nome}
        onChange={(evento) => setNome(evento.target.value)}
        required
        maxLength={ITEM_MAXIMO}
      />
      <div className={layout.linha}>
        <Select rotulo="Prioridade" value={prioridade} onChange={(evento) => ehPrioridade(evento.target.value) && setPrioridade(evento.target.value)}>
          {PRIORIDADES.map((opcao) => (
            <option key={opcao} value={opcao}>
              {ROTULO_PRIORIDADE[opcao]}
            </option>
          ))}
        </Select>
        <Input rotulo="Comprar até (opcional)" type="month" value={prazo} onChange={(evento) => setPrazo(evento.target.value)} />
      </div>
      {item && (
        <Select rotulo="Situação" value={status} onChange={(evento) => ehStatusEditavel(evento.target.value) && setStatus(evento.target.value)}>
          {STATUS_EDITAVEIS.map((opcao) => (
            <option key={opcao} value={opcao}>
              {ROTULO_STATUS[opcao]}
            </option>
          ))}
        </Select>
      )}
      <MensagemErro texto={erro} />
      <div className={layout.acoes}>
        <Button type="submit">{item ? 'Salvar alterações' : 'Adicionar'}</Button>
        {onCancelar && (
          <Button variante="discreto" onClick={onCancelar}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  )
}
