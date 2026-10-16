import type { EtapaDaCotacao } from '../../../shared/progresso'

// Fase da cotação do item na tela (T-21): as etapas que o main avisa, mais o fim.
export type FaseDoFluxo = EtapaDaCotacao | 'pronto' | 'erro'
export type SituacaoDoPasso = 'feito' | 'atual' | 'pendente' | 'pulado' | 'falhou'

export interface PassoDoFluxo {
  rotulo: string
  situacao: SituacaoDoPasso
}

interface Andamento {
  fase: FaseDoFluxo
  // Onde estava quando falhou (fase "erro").
  faseDoErro?: EtapaDaCotacao
  // Depois de pronto: quem conferiu as ofertas (null = filtro por termos, D34) e quantas havia.
  modelo?: string | null
  encontradas?: number
}

const ORDEM: EtapaDaCotacao[] = ['buscando', 'conferindo', 'salvando']

function situacao(etapa: EtapaDaCotacao, { fase, faseDoErro, modelo }: Andamento): SituacaoDoPasso {
  if (fase === 'pronto') return etapa === 'conferindo' && !modelo ? 'pulado' : 'feito'
  const atual = fase === 'erro' ? (faseDoErro ?? 'buscando') : fase
  const posicao = ORDEM.indexOf(etapa) - ORDEM.indexOf(atual)
  if (posicao < 0) return 'feito'
  if (posicao > 0) return 'pendente'
  return fase === 'erro' ? 'falhou' : 'atual'
}

function rotuloDaConferencia(conferencia: SituacaoDoPasso, encontradas: number | undefined): string {
  if (conferencia !== 'pulado') return 'Assistente confere as ofertas'
  // Sem ofertas, nada para conferir (o assistente nem é chamado).
  if (encontradas === 0) return 'Nenhuma oferta para o assistente conferir'
  return 'Assistente indisponível: valeram as ofertas com todos os termos'
}

// Busca → conferência pelo assistente → cotação (CLAUDE.md, etapas 3 a 5).
export function passosDoFluxo(consulta: string, andamento: Andamento): PassoDoFluxo[] {
  const conferencia = situacao('conferindo', andamento)
  return [
    { rotulo: `Buscar ofertas de “${consulta}” no Google Shopping`, situacao: situacao('buscando', andamento) },
    { rotulo: rotuloDaConferencia(conferencia, andamento.encontradas), situacao: conferencia },
    { rotulo: 'Calcular e salvar a cotação', situacao: situacao('salvando', andamento) },
  ]
}
