import type { LucideIcon } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { mensagemDeErro } from '../../app/api'
import { BotaoConfirmar } from '../../ui/BotaoConfirmar'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Input } from '../../ui/Input'
import layout from '../../ui/layout.module.css'
import { MensagemErro } from '../../ui/Mensagem'
import type { Tom } from '../../ui/tom'

interface CartaoSegredoProps {
  titulo: string
  tom: Tom
  icone: LucideIcon
  descricao: ReactNode
  rotulo: string
  placeholder: string
  ondeObter: string
  // Situação atual (ex.: "Conectado ao gpt-oss:20b."), vinda do main.
  situacao: ReactNode
  configurado: boolean
  erro?: string
  definir: (valor: string | null) => Promise<unknown>
}

// Chave ou token guardado cifrado no main: o valor nunca volta para a tela, só se está configurado.
export function CartaoSegredo(props: CartaoSegredoProps) {
  const [valor, setValor] = useState('')
  const [erroAcao, setErroAcao] = useState<string>()

  async function definir(novo: string | null) {
    try {
      await props.definir(novo)
      setValor('')
      setErroAcao(undefined)
    } catch (falha) {
      setErroAcao(mensagemDeErro(falha))
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (valor.trim()) void definir(valor.trim())
  }

  return (
    <Card titulo={props.titulo} tom={props.tom} icone={props.icone}>
      <form className={layout.formulario} onSubmit={enviar}>
        <span className={layout.nota}>{props.descricao}</span>
        <MensagemErro texto={props.erro ?? erroAcao} />
        <p>{props.situacao}</p>
        <Input
          rotulo={props.configurado ? `Trocar ${props.rotulo.toLocaleLowerCase('pt-BR')}` : props.rotulo}
          type="password"
          autoComplete="off"
          placeholder={props.placeholder}
          value={valor}
          onChange={(evento) => setValor(evento.target.value)}
        />
        <span className={layout.nota}>{props.ondeObter}</span>
        <div className={layout.acoes}>
          <Button type="submit" disabled={!valor.trim()}>
            Salvar
          </Button>
          {props.configurado && (
            <BotaoConfirmar
              rotulo={`Remover ${props.rotulo.toLocaleLowerCase('pt-BR')}`}
              rotuloConfirmar="Confirmar remoção"
              onConfirmar={() => void definir(null)}
            />
          )}
        </div>
      </form>
    </Card>
  )
}
