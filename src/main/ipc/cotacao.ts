import type { ResultadoComAviso } from '../../agent/search/buscar-ofertas'
import { SemOfertas } from '../../agent/search/buscar-ofertas'
import { resumirCotacao } from '../../core/cotacao/cotacao'
import type { TokenApify } from '../cofre'
import { ErroParaUsuario } from '../erros'
import type { Handlers } from './index'

type CanaisCotacao = 'cotacao:pesquisar' | 'config:obterApify' | 'config:definirTokenApify'

interface Dependencias {
  tokenApify: TokenApify
  buscar: (termo: string, tokenApify: string | null) => Promise<ResultadoComAviso>
}

export function criarHandlersCotacao({ tokenApify, buscar }: Dependencias): Pick<Handlers, CanaisCotacao> {
  return {
    'cotacao:pesquisar': async ({ produto }) => {
      try {
        const { fonte, aviso, ofertas } = await buscar(produto, tokenApify.ler())
        return { produto, fonte, aviso, ...resumirCotacao(ofertas, produto) }
      } catch (erro) {
        if (erro instanceof SemOfertas) throw new ErroParaUsuario(erro.message)
        throw erro
      }
    },
    'config:obterApify': () => ({ tokenConfigurado: tokenApify.ler() !== null }),
    'config:definirTokenApify': ({ token }) => {
      tokenApify.gravar(token)
      return {}
    },
  }
}
