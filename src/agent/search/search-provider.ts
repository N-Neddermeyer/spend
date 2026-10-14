import type { FonteDeOfertas, Oferta } from '../../shared/schemas/cotacao'

// Contrato de toda fonte de preços (D4). Cada oferta traz título, loja, URL e o preço já em
// centavos (lido do texto bruto pelo core). Falha prevista é ErroDeBusca, com mensagem em português.
export interface SearchProvider {
  readonly fonte: FonteDeOfertas
  buscar(termo: string): Promise<Oferta[]>
}

export interface ResultadoDaBusca {
  fonte: FonteDeOfertas
  ofertas: Oferta[]
}

// Erro previsto da busca, com mensagem para o usuário; os demais viram mensagem genérica.
export class ErroDeBusca extends Error {}
