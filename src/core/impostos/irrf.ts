import { dividirArredondando, ehCentavos, type Centavos } from '../money'
import { VALOR_MENSAL_MAXIMO } from '../../shared/schemas/comum'
import {
  ESCALA_COEFICIENTE,
  ESCALA_PONTOS_BASE,
  type DetalheIrrf,
  type ParametrosIrrf,
} from '../../shared/schemas/impostos'

export interface EntradaIrrf {
  bruto: Centavos
  inss: Centavos
  dependentes: number
}

function validar({ bruto, inss, dependentes }: EntradaIrrf): void {
  if (!ehCentavos(bruto) || bruto < 0) throw new Error(`Salário bruto inválido: ${bruto}`)
  if (bruto > VALOR_MENSAL_MAXIMO) throw new Error('Salário bruto acima do máximo suportado (R$ 10 milhões)')
  if (!ehCentavos(inss) || inss < 0) throw new Error(`INSS inválido: ${inss}`)
  if (!Number.isInteger(dependentes) || dependentes < 0) throw new Error(`Dependentes inválido: ${dependentes}`)
}

function impostoPelaTabela(base: Centavos, faixas: ParametrosIrrf['faixas']): Centavos {
  const faixa = faixas.find(({ ate }) => ate === null || base <= ate)
  if (!faixa) throw new Error('Tabela de IRRF sem faixa para a base de cálculo')
  const impostoSemDeducao = dividirArredondando(base * faixa.aliquotaPontosBase, ESCALA_PONTOS_BASE)
  return Math.max(0, impostoSemDeducao - faixa.deducao)
}

// Lei 15.270/2025: a redução incide sobre o rendimento tributável bruto, não sobre a base.
function reducaoDoRedutor(bruto: Centavos, impostoTabela: Centavos, redutor: ParametrosIrrf['redutor']): Centavos {
  if (!redutor || bruto > redutor.reducaoParcialAte) return 0
  if (bruto <= redutor.isencaoTotalAte) return Math.min(impostoTabela, redutor.reducaoMaximaIsencao)

  const parcelaVariavel = dividirArredondando(bruto * redutor.coeficienteMilionesimos, ESCALA_COEFICIENTE)
  return Math.min(impostoTabela, Math.max(0, redutor.constante - parcelaVariavel))
}

export function calcularIrrf(entrada: EntradaIrrf, parametros: ParametrosIrrf): DetalheIrrf {
  validar(entrada)
  const { bruto, inss, dependentes } = entrada

  // O desconto simplificado substitui todas as deduções legais quando é mais vantajoso.
  const deducaoLegal = inss + dependentes * parametros.deducaoPorDependente
  const usaSimplificada = parametros.descontoSimplificado > deducaoLegal
  const deducao = usaSimplificada ? parametros.descontoSimplificado : deducaoLegal

  const base = Math.max(0, bruto - deducao)
  const impostoTabela = impostoPelaTabela(base, parametros.faixas)
  const reducao = reducaoDoRedutor(bruto, impostoTabela, parametros.redutor)

  return {
    deducaoAplicada: usaSimplificada ? 'simplificada' : 'legal',
    deducao,
    base,
    impostoTabela,
    reducao,
    irrf: impostoTabela - reducao,
  }
}
