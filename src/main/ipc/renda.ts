import { salarioRecebidoNoMes } from '../../core/renda/renda'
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
    'renda:detalhe': ({ competencia }) => {
      const dependentes = config.ler('dependentesIrrf')
      const fontes = {
        rendas: renda.listar(),
        tabelasInss: impostos.listar('INSS'),
        tabelasIrrf: impostos.listar('IRRF'),
        dependentes,
      }
      return { ...salarioRecebidoNoMes(fontes, competencia), dependentes }
    },
  }
}
