import { ErroDeBusca, type ResultadoDaBusca } from './ofertas'

export interface ResultadoComAviso extends ResultadoDaBusca {
  aviso: string | null
}

export interface Fontes {
  google: (termo: string) => Promise<ResultadoDaBusca>
  apify: (termo: string, token: string) => Promise<ResultadoDaBusca>
  // Recebe os erros inesperados (detalhe técnico, em inglês) para o log; o usuário vê só a mensagem genérica.
  registrar: (erro: unknown) => void
}

export class SemOfertas extends Error {}

const FALHA_INESPERADA = 'Falha inesperada na busca.'

// D4 (opção C): Google Shopping na janela oculta primeiro, de graça; a Apify entra só se
// houver token e o Google falhar ou não trouxer nenhuma oferta.
export async function buscarOfertas(termo: string, tokenApify: string | null, fontes: Fontes): Promise<ResultadoComAviso> {
  function motivo(erro: unknown): string {
    if (erro instanceof ErroDeBusca) return erro.message
    fontes.registrar(erro)
    return FALHA_INESPERADA
  }

  let falhaDoGoogle: string
  try {
    const doGoogle = await fontes.google(termo)
    if (doGoogle.ofertas.length > 0) return { ...doGoogle, aviso: null }
    falhaDoGoogle = 'O Google Shopping não trouxe ofertas.'
  } catch (erro) {
    falhaDoGoogle = motivo(erro)
  }

  if (!tokenApify) throw new SemOfertas(`${falhaDoGoogle} Configure um token da Apify em Configurações para usar a busca reserva.`)
  try {
    const daApify = await fontes.apify(termo, tokenApify)
    return { ...daApify, aviso: `${falhaDoGoogle} Usada a busca reserva (Apify).` }
  } catch (erro) {
    throw new SemOfertas(`${falhaDoGoogle} A busca reserva também falhou: ${motivo(erro)}`)
  }
}
