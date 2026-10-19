import { fluxoDoMes } from '../../core/dashboard/fluxo'
import { projecao } from '../../core/dashboard/projecao'
import { resumoDoMes, type DadosFinanceiros } from '../../core/dashboard/resumo'
import { simularCompra } from '../../core/simulacao/simulacao'
import type { RepositorioConfig } from '../db/repositories/config'
import type { RepositorioGastosFixos } from '../db/repositories/gastos-fixos'
import type { RepositorioImpostos } from '../db/repositories/impostos'
import type { RepositorioParcelados } from '../db/repositories/parcelados'
import type { RepositorioRenda } from '../db/repositories/renda'
import type { Handlers } from './index'

interface Repositorios {
  renda: RepositorioRenda
  impostos: RepositorioImpostos
  config: RepositorioConfig
  gastosFixos: RepositorioGastosFixos
  parcelados: RepositorioParcelados
}

// Só junta os dados dos repositórios; todo cálculo é do core (resumo, fluxo, projeção e simulação).
export function criarHandlersDashboard(repositorios: Repositorios): Pick<Handlers, 'dashboard:obter' | 'dashboard:simular'> {
  function dadosFinanceiros(): DadosFinanceiros {
    return {
      rendas: repositorios.renda.listar(),
      tabelasInss: repositorios.impostos.listar('INSS'),
      tabelasIrrf: repositorios.impostos.listar('IRRF'),
      dependentes: repositorios.config.ler('dependentesIrrf'),
      gastosFixos: repositorios.gastosFixos.listar(),
      parcelados: repositorios.parcelados.listar(),
    }
  }

  return {
    'dashboard:obter': ({ competencia }) => {
      const dados = dadosFinanceiros()
      const resumo = resumoDoMes(dados, competencia)
      return { resumo, fluxo: fluxoDoMes(resumo), projecao: projecao(dados, competencia) }
    },
    // "Posso comprar?" (T-23): só lê, nada é gravado.
    'dashboard:simular': ({ competencia, compra }) => simularCompra(dadosFinanceiros(), compra, competencia),
  }
}
