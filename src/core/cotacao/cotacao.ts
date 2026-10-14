import { VALOR_MAXIMO } from '../../shared/schemas/comum'
import type { Oferta } from '../../shared/schemas/cotacao'
import { parseReais, type Centavos } from '../money'
import { agregar } from './agregacao'

// Primeiro valor "R$ 1.234,56" do texto. Lojas e buscadores juntam sufixos ("agora"),
// usam espaço não separável e às vezes omitem os centavos ("R$ 3.499").
const PRECO_NO_TEXTO = /R\$\s*(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/u

// Preço zero ou acima do teto do app (erro de leitura ou anúncio estranho) descarta só a oferta.
export function precoDoTexto(texto: string): Centavos | null {
  const achado = PRECO_NO_TEXTO.exec(texto)
  if (!achado?.[1]) return null
  const centavos = parseReais(achado[1])
  return centavos > 0 && centavos <= VALOR_MAXIMO ? centavos : null
}

// Unidades que aparecem coladas ou separadas do número ("400L", "400 litros", "128 GB").
const UNIDADES: Record<string, string> = {
  l: 'l', lt: 'l', lts: 'l', litro: 'l', litros: 'l',
  gb: 'gb', tb: 'tb', kg: 'kg', w: 'w', v: 'v', mah: 'mah',
  pol: 'pol', polegada: 'pol', polegadas: 'pol',
}
const IGNORADAS = new Set(['de', 'da', 'do', 'das', 'dos', 'com', 'para', 'e', 'a', 'o', 'em', 'cor'])

function normalizar(texto: string): string[] {
  const sem = texto
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
  // Separa número de unidade ("400l" → "400 l") sem quebrar códigos de modelo ("brm54jb").
  const comUnidades = sem.replace(/\b(\d+)([a-z]+)\b/g, (trecho: string, numero: string, sufixo: string) =>
    UNIDADES[sufixo] ? `${numero} ${sufixo}` : trecho,
  )
  return comUnidades
    .split(' ')
    .filter(Boolean)
    .map((palavra) => UNIDADES[palavra] ?? palavra)
}

export function termosDaBusca(busca: string): string[] {
  return [...new Set(normalizar(busca).filter((termo) => !IGNORADAS.has(termo)))]
}

// Número e unidade precisam bater exatamente ("15" não aceita "150"); palavras e códigos
// aceitam continuação ("brm54jb" aceita "brm54jbana", "geladeira" aceita "geladeiras").
function termoPresente(termo: string, palavras: string[]): boolean {
  const exato = /^\d+$/.test(termo) || Object.values(UNIDADES).includes(termo)
  return palavras.some((palavra) => (exato ? palavra === termo : palavra.startsWith(termo)))
}

export function bateComBusca(titulo: string, termos: string[]): boolean {
  const palavras = normalizar(titulo)
  return termos.length > 0 && termos.every((termo) => termoPresente(termo, palavras))
}

export interface ResumoCotacao {
  encontradas: number
  // As que entram nas estatísticas, da mais barata para a mais cara.
  ofertas: Oferta[]
  foraDaCurva: Oferta[]
  media: Centavos | null
  mediana: Centavos | null
  maximo: Centavos | null
  maisBarata: Oferta | null
  baixaConfianca: boolean
}

// A mesma oferta aparece em mais de uma seção da página (patrocinados e lista).
export function semRepetidas(ofertas: Oferta[]): Oferta[] {
  const vistas = new Set<string>()
  return ofertas.filter((oferta) => {
    const chave = `${normalizar(oferta.titulo).join(' ')}|${oferta.loja.toLocaleLowerCase('pt-BR')}|${oferta.preco}`
    if (vistas.has(chave)) return false
    vistas.add(chave)
    return true
  })
}

// `aceitas`: as que valem para a especificação (pelos termos, D34, ou conferidas pelo LLM, T-20).
// Fora da curva (IQR) e estatísticas ficam com o core.
export function resumirAceitas(encontradas: number, aceitas: Oferta[]): ResumoCotacao {
  const agregado = agregar(aceitas)
  if (!agregado)
    return { encontradas, ofertas: [], foraDaCurva: [], media: null, mediana: null, maximo: null, maisBarata: null, baixaConfianca: true }
  const { ofertas, foraDaCurva, media, mediana, maximo, baixaConfianca } = agregado
  return { encontradas, ofertas, foraDaCurva, media, mediana, maximo, maisBarata: ofertas[0] ?? null, baixaConfianca }
}

// Cotação sem LLM (D34): valem as ofertas com todos os termos da busca.
export function resumirCotacao(ofertas: Oferta[], busca: string): ResumoCotacao {
  const termos = termosDaBusca(busca)
  const unicas = semRepetidas(ofertas)
  return resumirAceitas(unicas.length, unicas.filter((oferta) => bateComBusca(oferta.titulo, termos)))
}
