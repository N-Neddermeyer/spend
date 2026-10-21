import type { RepositorioConfig } from '../db/repositories/config'
import type { Handlers } from './index'

type CanaisTema = 'config:obterTema' | 'config:definirTema'

// Tema do app (T-26, D45): só guarda qual dos três; as cores ficam em tokens.css.
export function criarHandlersTema({ config }: { config: RepositorioConfig }): Pick<Handlers, CanaisTema> {
  return {
    'config:obterTema': () => config.ler('tema'),
    'config:definirTema': ({ tema }) => {
      config.gravar('tema', tema)
      return config.ler('tema')
    },
  }
}
