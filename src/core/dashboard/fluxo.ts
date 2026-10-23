import type { Fluxo, GrupoDoFluxo, IdBaseDoFluxo, IdNoFluxo, ResumoMes } from '../../shared/schemas/dashboard'
import type { GastoFixo } from '../../shared/schemas/gastos-fixos'
import type { Parcelado } from '../../shared/schemas/parcelados'
import { somar, type Centavos } from '../money'
import { parcelaNaCompetencia, type DadosDoCronograma } from '../parcelados/parcelados'

const ROTULOS: Record<IdBaseDoFluxo, string> = {
  bruto: 'Salário bruto',
  impostos: 'Impostos',
  liquido: 'Líquido',
  deficit: 'Déficit',
  gastosFixos: 'Gastos fixos',
  parcelas: 'Parcelas',
  sobra: 'Sobra',
}

const ROTULO_DOS_OUTROS: Record<GrupoDoFluxo, string> = {
  gastosFixos: 'Outros gastos fixos',
  parcelas: 'Outras parcelas',
}

// Cada grupo ramifica em no máximo 6 nós: com mais itens, os 5 maiores e "Outros" com o resto.
export const MAXIMO_DE_RAMOS = 6

export interface ItemDoMes {
  id: number
  nome: string
  valor: Centavos
}

export type ItensDoMes = Record<GrupoDoFluxo, ItemDoMes[]>

const SEM_ITENS: ItensDoMes = { gastosFixos: [], parcelas: [] }

const VAZIO: Fluxo = { nos: [], ligacoes: [] }

// O que forma os totais de Gastos fixos e Parcelas do mês, item a item (mesma regra do resumo).
export function itensDoMes(
  dados: { gastosFixos: readonly GastoFixo[]; parcelados: readonly (DadosDoCronograma & Pick<Parcelado, 'id' | 'descricao'>)[] },
  competencia: string,
): ItensDoMes {
  return {
    gastosFixos: dados.gastosFixos.filter(({ ativo }) => ativo).map(({ id, nome, valor }) => ({ id, nome, valor })),
    parcelas: dados.parcelados.flatMap((parcelado) => {
      const valor = parcelaNaCompetencia(parcelado, competencia)?.valor ?? 0
      return valor > 0 ? [{ id: parcelado.id, nome: parcelado.descricao, valor }] : []
    }),
  }
}

// Do maior para o menor (empate pelo nome); além do máximo, o resto vira um nó "Outros".
function ramos(grupo: GrupoDoFluxo, itens: ItemDoMes[]): { id: IdNoFluxo; rotulo: string; valor: Centavos }[] {
  const ordenados = [...itens].sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome, 'pt-BR'))
  const proprios = ordenados.length > MAXIMO_DE_RAMOS ? ordenados.slice(0, MAXIMO_DE_RAMOS - 1) : ordenados
  const resto = ordenados.slice(proprios.length)
  return [
    ...proprios.map(({ id, nome, valor }) => ({ id: `${grupo}:${id}` as const, rotulo: nome, valor })),
    ...(resto.length > 0
      ? [{ id: `${grupo}:outros` as const, rotulo: ROTULO_DOS_OUTROS[grupo], valor: somar(...resto.map(({ valor }) => valor)) }]
      : []),
  ]
}

// Sankey Bruto → Impostos/Líquido → Gastos fixos/Parcelas/Sobra → cada gasto e cada parcelado.
// Em cada nó a soma das saídas é igual à das entradas: quando o comprometido passa do líquido,
// a diferença entra no Líquido por um nó "Déficit" em vez de virar uma sobra negativa.
export function fluxoDoMes(resumo: ResumoMes, itens: ItensDoMes = SEM_ITENS): Fluxo {
  // Sem tabela de imposto o líquido é desconhecido, não zero: mostrar déficit seria falso.
  if (resumo.aviso?.tipo === 'sem-tabela') return VAZIO

  const bruto = resumo.salario?.salarioBruto ?? 0
  const deficit = Math.max(0, -resumo.sobra)
  const ligacoes: Fluxo['ligacoes'] = [
    { de: 'bruto', para: 'impostos', valor: bruto - resumo.liquido },
    { de: 'bruto', para: 'liquido', valor: resumo.liquido },
    { de: 'deficit', para: 'liquido', valor: deficit },
    { de: 'liquido', para: 'gastosFixos', valor: resumo.gastosFixos },
    { de: 'liquido', para: 'parcelas', valor: resumo.parcelas },
    { de: 'liquido', para: 'sobra', valor: Math.max(0, resumo.sobra) },
  ]
  const rotulos = new Map<IdNoFluxo, string>(Object.entries(ROTULOS) as [IdBaseDoFluxo, string][])

  // Só ramifica se os itens fecham com o total do grupo (senão o nó não conservaria).
  for (const grupo of ['gastosFixos', 'parcelas'] as const) {
    const filhos = ramos(grupo, itens[grupo].filter(({ valor }) => valor > 0))
    if (somar(...filhos.map(({ valor }) => valor)) !== resumo[grupo]) continue
    for (const { id, rotulo, valor } of filhos) {
      rotulos.set(id, rotulo)
      ligacoes.push({ de: grupo, para: id, valor })
    }
  }

  // O Sankey não desenha ligação de valor zero; um nó sem ligações ficaria solto.
  const ativas = ligacoes.filter((ligacao) => ligacao.valor > 0)
  const usados = new Set(ativas.flatMap((ligacao) => [ligacao.de, ligacao.para]))
  const nos = [...rotulos].filter(([id]) => usados.has(id)).map(([id, rotulo]) => ({ id, rotulo }))
  return { nos, ligacoes: ativas }
}
