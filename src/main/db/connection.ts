import Database from 'better-sqlite3'

export type Banco = Database.Database

export function ehErroSqlite(erro: unknown, codigo: string): boolean {
  return erro instanceof Error && 'code' in erro && erro.code === codigo
}

export function abrirBanco(caminho: string): Banco {
  const banco = new Database(caminho)
  banco.pragma('journal_mode = WAL')
  banco.pragma('foreign_keys = ON')
  return banco
}

// VACUUM INTO gera cópia consistente mesmo em modo WAL, ao contrário de copiar o arquivo.
export function fazerBackup(banco: Banco, destino: string): void {
  banco.prepare('VACUUM INTO ?').run(destino)
}
