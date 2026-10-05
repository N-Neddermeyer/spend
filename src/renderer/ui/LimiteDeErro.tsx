import { Component, type ReactNode } from 'react'
import { MensagemErro } from './Mensagem'

interface LimiteDeErroProps {
  mensagem: string
  children: ReactNode
}

// Contém a falha de um trecho (ex.: chunk lazy que não carregou) sem derrubar a página.
export class LimiteDeErro extends Component<LimiteDeErroProps, { falhou: boolean }> {
  override state = { falhou: false }

  static getDerivedStateFromError() {
    return { falhou: true }
  }

  override render() {
    return this.state.falhou ? <MensagemErro texto={this.props.mensagem} /> : this.props.children
  }
}
