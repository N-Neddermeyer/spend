import type { Banco } from './connection'

export interface Migracao {
  versao: number
  nome: string
  sql: string
}

const NOME_MIGRACAO = /(?:^|\/)(\d{3})_([a-z0-9_]+)\.sql$/

export function carregarMigracoes(arquivos: Record<string, string>): Migracao[] {
  const migracoes = Object.entries(arquivos).map(([caminho, sql]) => {
    const partes = NOME_MIGRACAO.exec(caminho)
    if (!partes) throw new Error(`Nome de migração inválido (esperado NNN_descricao.sql): ${caminho}`)
    return { versao: Number(partes[1]), nome: `${partes[1]}_${partes[2]}`, sql }
  })

  migracoes.sort((a, b) => a.versao - b.versao)
  migracoes.forEach((migracao, indice) => {
    if (migracao.versao !== indice + 1) throw new Error(`Sequência de migrações quebrada em ${migracao.nome}`)
  })
  return migracoes
}

export const MIGRACOES = carregarMigracoes(
  import.meta.glob<string>('./migrations/*.sql', { query: '?raw', import: 'default', eager: true }),
)

export function versaoDoBanco(banco: Banco): number {
  return banco.pragma('user_version', { simple: true }) as number
}

export function haMigracoesPendentes(banco: Banco, migracoes: readonly Migracao[] = MIGRACOES): boolean {
  return versaoDoBanco(banco) < (migracoes.at(-1)?.versao ?? 0)
}

export function migrar(banco: Banco, migracoes: readonly Migracao[] = MIGRACOES): { de: number; para: number } {
  const de = versaoDoBanco(banco)
  const ultima = migracoes.at(-1)?.versao ?? 0
  if (de > ultima) throw new Error(`Banco na versão ${de}, mais nova que o app (${ultima}). Atualize o SPEND.`)

  const pendentes = migracoes.filter((migracao) => migracao.versao > de)
  if (pendentes.length === 0) return { de, para: de }

  banco.transaction(() => {
    for (const migracao of pendentes) banco.exec(migracao.sql)
    banco.pragma(`user_version = ${ultima}`)
  })()
  return { de, para: ultima }
}
