import type { Entrada, NomeCanal, Saida } from '../../shared/ipc'

// Ponto único de acesso ao main: devolve os dados ou lança Error com a mensagem para o usuário.
export async function chamar<C extends NomeCanal>(canal: C, entrada: Entrada<C>): Promise<Saida<C>> {
  const resultado = await window.api.invocar(canal, entrada)
  if (!resultado.ok) throw new Error(resultado.erro)
  return resultado.dados
}

export function mensagemDeErro(falha: unknown): string {
  return falha instanceof Error ? falha.message : String(falha)
}
