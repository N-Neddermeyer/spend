import { calcularSalarioLiquido } from '../../core/renda/renda'
import { valorVigente } from '../../core/vigencia'
import type { DetalheRenda } from '../../shared/schemas/renda'
import type { RepositorioConfig } from '../db/repositories/config'
import type { RepositorioImpostos } from '../db/repositories/impostos'
import type { RepositorioRenda } from '../db/repositories/renda'
import type { Handlers } from './index'

type CanaisRenda = 'renda:obter' | 'renda:salvar' | 'renda:excluir' | 'renda:definirDependentes' | 'renda:detalhe'

interface Repositorios {
  renda: RepositorioRenda
  impostos: RepositorioImpostos
  config: RepositorioConfig
}

export function criarHandlersRenda({ renda, impostos, config }: Repositorios): Pick<Handlers, CanaisRenda> {
  function detalhe(competencia: string): DetalheRenda {
    const salario = valorVigente(renda.listar(), competencia)
    if (!salario) return { status: 'sem-renda', competencia }

    const inss = impostos.vigente('INSS', competencia)
    if (!inss) return { status: 'sem-tabela', competencia, tipo: 'INSS' }
    const irrf = impostos.vigente('IRRF', competencia)
    if (!irrf) return { status: 'sem-tabela', competencia, tipo: 'IRRF' }

    const dependentes = config.ler('dependentesIrrf')
    const calculo = calcularSalarioLiquido(salario.salarioBruto, dependentes, {
      inss: inss.parametros,
      irrf: irrf.parametros,
    })
    return { status: 'ok', competencia, dependentes, ...calculo }
  }

  return {
    'renda:obter': () => ({ historico: renda.listar(), dependentes: config.ler('dependentesIrrf') }),
    'renda:salvar': (nova) => renda.salvar(nova),
    'renda:excluir': ({ id }) => {
      renda.excluir(id)
      return {}
    },
    'renda:definirDependentes': ({ dependentes }) => {
      config.gravar('dependentesIrrf', dependentes)
      return {}
    },
    'renda:detalhe': ({ competencia }) => detalhe(competencia),
  }
}
