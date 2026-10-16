import type { Entrada, NomeCanal, Saida } from '../../shared/ipc'
import type { EtapaDaCotacao } from '../../shared/progresso'

// Ponto único de acesso ao main: devolve os dados ou lança Error com a mensagem para o usuário.
export async function chamar<C extends NomeCanal>(canal: C, entrada: Entrada<C>): Promise<Saida<C>> {
  const resultado = await window.api.invocar(canal, entrada)
  if (!resultado.ok) throw new Error(resultado.erro)
  return resultado.dados
}

export function mensagemDeErro(falha: unknown): string {
  return falha instanceof Error ? falha.message : String(falha)
}

// Etapas da cotação do item em andamento (T-21); devolve a função que para de ouvir.
export function ouvirProgresso(ouvinte: (etapa: EtapaDaCotacao) => void): () => void {
  return window.api.aoProgresso(ouvinte)
}
