// Cotação sem nenhuma oferta válida: sem todos os termos (D34) ou recusadas pelo assistente
// (T-20, `conferida`); usada no resultado avulso e na lista.
export function semOfertasCompativeis(encontradas: number, conferida: boolean): string {
  if (encontradas === 0) return 'Nenhuma oferta encontrada.'
  if (conferida) {
    const inicio = encontradas === 1 ? 'A única oferta encontrada não é' : `Nenhuma das ${encontradas} ofertas encontradas é`
    return `${inicio} o produto buscado, segundo o assistente. Refine a busca ou tente de novo mais tarde.`
  }
  const inicio = encontradas === 1 ? 'A única oferta encontrada não tem' : `Nenhuma das ${encontradas} ofertas encontradas tem`
  return `${inicio} todos os termos buscados. Tente um nome mais curto ou sem detalhes.`
}

export const BAIXA_CONFIANCA = 'baixa confiança: menos de 3 preços'

export function foraDaCurva(quantidade: number): string {
  return quantidade === 1 ? '1 oferta com preço fora da curva ficou de fora' : `${quantidade} ofertas com preço fora da curva ficaram de fora`
}

export const AVISO_DE_CAPTCHA =
  'Pesquisando no Google Shopping. Se abrir uma janela pedindo para confirmar que você não é um robô, conclua a verificação nela.'
