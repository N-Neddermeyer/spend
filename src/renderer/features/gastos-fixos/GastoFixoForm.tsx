import { useState, type FormEvent } from 'react'
import { formatarParaEdicao, parseReais } from '../../../core/money'
import type { Entrada } from '../../../shared/ipc'
import type { Categoria, GastoFixo, NovaCategoria } from '../../../shared/schemas/gastos-fixos'
import { mensagemDeErro } from '../../app/api'
import { Button } from '../../ui/Button'
import { Checkbox } from '../../ui/Checkbox'
import { Input } from '../../ui/Input'
import { MensagemErro } from '../../ui/Mensagem'
import { Select } from '../../ui/Select'
import estilos from './GastosFixosPage.module.css'

const NOVA_CATEGORIA = 'nova'

interface GastoFixoFormProps {
  categorias: Categoria[]
  gasto?: GastoFixo
  onSalvar: (gasto: Entrada<'gastosFixos:salvar'>) => Promise<unknown>
  onCriarCategoria: (categoria: NovaCategoria) => Promise<Categoria>
  onCancelar?: () => void
}

// Um único formulário: sem `gasto` cria, com `gasto` edita (use `key` para reiniciar).
export function GastoFixoForm({ categorias, gasto, onSalvar, onCriarCategoria, onCancelar }: GastoFixoFormProps) {
  const [nome, setNome] = useState(gasto?.nome ?? '')
  const [valor, setValor] = useState(gasto ? formatarParaEdicao(gasto.valor) : '')
  const [dia, setDia] = useState(String(gasto?.diaVencimento ?? ''))
  const [categoria, setCategoria] = useState(String(gasto?.categoriaId ?? categorias[0]?.id ?? NOVA_CATEGORIA))
  const [nomeCategoria, setNomeCategoria] = useState('')
  const [ativo, setAtivo] = useState(gasto?.ativo ?? true)
  const [erroValor, setErroValor] = useState<string>()
  const [erro, setErro] = useState<string>()

  const criandoCategoria = categoria === NOVA_CATEGORIA

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    setErro(undefined)
    let centavos: number
    try {
      centavos = parseReais(valor)
      setErroValor(undefined)
    } catch {
      setErroValor('Informe um valor como 1.500,00')
      return
    }
    try {
      let categoriaId = Number(categoria)
      if (criandoCategoria) {
        categoriaId = (await onCriarCategoria({ nome: nomeCategoria })).id
        // Já criada: se salvar o gasto falhar, a nova tentativa não recria a categoria.
        setCategoria(String(categoriaId))
        setNomeCategoria('')
      }
      await onSalvar({ id: gasto?.id, nome, valor: centavos, diaVencimento: Number(dia), categoriaId, ativo })
      if (gasto) return onCancelar?.()
      setNome('')
      setValor('')
      setDia('')
    } catch (falha) {
      setErro(mensagemDeErro(falha))
    }
  }

  return (
    <form className={estilos.formulario} onSubmit={salvar}>
      <Input rotulo="Nome" value={nome} onChange={(evento) => setNome(evento.target.value)} required maxLength={60} />
      <div className={estilos.linha}>
        <Input
          rotulo="Valor mensal (R$)"
          inputMode="decimal"
          placeholder="1.500,00"
          value={valor}
          onChange={(evento) => setValor(evento.target.value)}
          erro={erroValor}
          required
        />
        <Input
          rotulo="Dia do vencimento"
          type="number"
          min={1}
          max={31}
          value={dia}
          onChange={(evento) => setDia(evento.target.value)}
          required
        />
      </div>
      <Select rotulo="Categoria" value={categoria} onChange={(evento) => setCategoria(evento.target.value)}>
        {categorias.map(({ id, nome: nomeDaCategoria }) => (
          <option key={id} value={id}>
            {nomeDaCategoria}
          </option>
        ))}
        <option value={NOVA_CATEGORIA}>+ Nova categoria…</option>
      </Select>
      {criandoCategoria && (
        <Input
          rotulo="Nome da nova categoria"
          value={nomeCategoria}
          onChange={(evento) => setNomeCategoria(evento.target.value)}
          required
          maxLength={40}
        />
      )}
      <Checkbox rotulo="Ativo" checked={ativo} onChange={(evento) => setAtivo(evento.target.checked)} />
      <MensagemErro texto={erro} />
      <div className={estilos.acoes}>
        <Button type="submit">{gasto ? 'Salvar alterações' : 'Adicionar'}</Button>
        {onCancelar && (
          <Button variante="discreto" onClick={onCancelar}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  )
}
