import type { Segredo } from '../cofre'
import type { Cotador } from '../cotador'
import type { Handlers } from './index'

type CanaisCotacao = 'cotacao:pesquisar' | 'config:obterApify' | 'config:definirTokenApify'

interface Dependencias {
  tokenApify: Segredo
  cotar: Cotador
}

export function criarHandlersCotacao({ tokenApify, cotar }: Dependencias): Pick<Handlers, CanaisCotacao> {
  return {
    'cotacao:pesquisar': ({ produto }) => cotar(produto),
    'config:obterApify': () => ({ tokenConfigurado: tokenApify.ler() !== null }),
    'config:definirTokenApify': ({ token }) => {
      tokenApify.gravar(token)
      return {}
    },
  }
}
