import { ErroDeBusca, type ResultadoDaBusca, type SearchProvider } from './search-provider'

export interface ResultadoComAviso extends ResultadoDaBusca {
  aviso: string | null
}

export interface Provedores {
  principal: SearchProvider
  // null quando não há token da Apify configurado.
  reserva: SearchProvider | null
  // Recebe os erros inesperados (detalhe técnico, em inglês) para o log; o usuário vê só a mensagem genérica.
  registrar: (erro: unknown) => void
}

export class SemOfertas extends Error {}

const FALHA_INESPERADA = 'Falha inesperada na busca.'
const NOME: Record<SearchProvider['fonte'], string> = { google: 'O Google Shopping', apify: 'A Apify' }
const NOME_CURTO: Record<SearchProvider['fonte'], string> = { google: 'Google Shopping', apify: 'Apify' }

// D4 (opção C): Google Shopping na janela oculta primeiro, de graça; a Apify entra só se
// houver token e o Google falhar ou não trouxer nenhuma oferta.
export async function buscarOfertas(termo: string, { principal, reserva, registrar }: Provedores): Promise<ResultadoComAviso> {
  function motivo(erro: unknown): string {
    if (erro instanceof ErroDeBusca) return erro.message
    registrar(erro)
    return FALHA_INESPERADA
  }

  let falha: string
  try {
    const ofertas = await principal.buscar(termo)
    if (ofertas.length > 0) return { fonte: principal.fonte, ofertas, aviso: null }
    falha = `${NOME[principal.fonte]} não trouxe ofertas.`
  } catch (erro) {
    falha = motivo(erro)
  }

  if (!reserva) throw new SemOfertas(`${falha} Configure um token da Apify em Configurações para usar a busca reserva.`)
  try {
    const ofertas = await reserva.buscar(termo)
    return { fonte: reserva.fonte, ofertas, aviso: `${falha} Usada a busca reserva (${NOME_CURTO[reserva.fonte]}).` }
  } catch (erro) {
    throw new SemOfertas(`${falha} A busca reserva também falhou: ${motivo(erro)}`)
  }
}
