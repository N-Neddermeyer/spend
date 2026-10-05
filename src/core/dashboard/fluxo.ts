import type { Fluxo, IdNoFluxo, ResumoMes } from '../../shared/schemas/dashboard'

const ROTULOS: Record<IdNoFluxo, string> = {
  bruto: 'Salário bruto',
  impostos: 'Impostos',
  liquido: 'Líquido',
  deficit: 'Déficit',
  gastosFixos: 'Gastos fixos',
  parcelas: 'Parcelas',
  sobra: 'Sobra',
}

const VAZIO: Fluxo = { nos: [], ligacoes: [] }

// Sankey Bruto → Impostos/Líquido → Gastos fixos/Parcelas/Sobra. Em cada nó a soma das
// saídas é igual à das entradas: quando o comprometido passa do líquido, a diferença
// entra no Líquido por um nó "Déficit" em vez de virar uma sobra negativa.
export function fluxoDoMes(resumo: ResumoMes): Fluxo {
  // Sem tabela de imposto o líquido é desconhecido, não zero: mostrar déficit seria falso.
  if (resumo.aviso?.tipo === 'sem-tabela') return VAZIO

  const bruto = resumo.salario?.salarioBruto ?? 0
  const deficit = Math.max(0, -resumo.sobra)
  const ligacoes = [
    { de: 'bruto', para: 'impostos', valor: bruto - resumo.liquido },
    { de: 'bruto', para: 'liquido', valor: resumo.liquido },
    { de: 'deficit', para: 'liquido', valor: deficit },
    { de: 'liquido', para: 'gastosFixos', valor: resumo.gastosFixos },
    { de: 'liquido', para: 'parcelas', valor: resumo.parcelas },
    { de: 'liquido', para: 'sobra', valor: Math.max(0, resumo.sobra) },
  ] satisfies Fluxo['ligacoes']

  // O Sankey não desenha ligação de valor zero; um nó sem ligações ficaria solto.
  const ativas = ligacoes.filter((ligacao) => ligacao.valor > 0)
  const usados = new Set(ativas.flatMap((ligacao) => [ligacao.de, ligacao.para]))
  const nos = (Object.keys(ROTULOS) as IdNoFluxo[])
    .filter((id) => usados.has(id))
    .map((id) => ({ id, rotulo: ROTULOS[id] }))
  return { nos, ligacoes: ativas }
}
