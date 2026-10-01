import { CONFIGURACOES, type NomeConfiguracao, type ValorConfiguracao } from '../../../shared/defaults'
import type { Banco } from '../connection'

export function criarRepositorioConfig(banco: Banco) {
  const selecionar = banco.prepare<[string], { valor: string }>('SELECT valor FROM config WHERE chave = ?')
  const gravar = banco.prepare<[string, string]>(
    'INSERT INTO config (chave, valor) VALUES (?, ?) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor',
  )

  return {
    ler<N extends NomeConfiguracao>(nome: N): ValorConfiguracao<N> {
      const { chave, schema, padrao } = CONFIGURACOES[nome]
      const linha = selecionar.get(chave)
      return (linha ? schema.parse(JSON.parse(linha.valor)) : padrao) as ValorConfiguracao<N>
    },

    gravar<N extends NomeConfiguracao>(nome: N, valor: ValorConfiguracao<N>): void {
      const { chave, schema } = CONFIGURACOES[nome]
      gravar.run(chave, JSON.stringify(schema.parse(valor)))
    },
  }
}

export type RepositorioConfig = ReturnType<typeof criarRepositorioConfig>
