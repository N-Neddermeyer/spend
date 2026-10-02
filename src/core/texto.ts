const COLLATOR = new Intl.Collator('pt-BR', { sensitivity: 'base' })

// SQLite só ignora maiúsculas em ASCII (COLLATE NOCASE); com acentos, "Saúde" e
// "SAÚDE" seriam diferentes. A chave normaliza em pt-BR para garantir unicidade.
export function chaveDeNome(nome: string): string {
  return nome.trim().toLocaleLowerCase('pt-BR')
}

export function compararNomes(a: string, b: string): number {
  return COLLATOR.compare(a, b)
}
