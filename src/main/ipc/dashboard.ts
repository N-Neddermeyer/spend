import { fluxoDoMes, itensDoMes } from '../../core/dashboard/fluxo'
import { projecao } from '../../core/dashboard/projecao'
import { resumoDoMes, type DadosFinanceiros } from '../../core/dashboard/resumo'
import { alertaDeLimite } from '../../core/limites'
import { simularCompra } from '../../core/simulacao/simulacao'
import type { Financas } from '../../shared/schemas/simulacao'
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
  transacao: <T>(fazer: () => T) => T
}

type CanaisDashboard =
  | 'dashboard:obter'
  | 'dashboard:simular'
  | 'dashboard:obterPersonalizacao'
  | 'dashboard:definirPersonalizacao'
  | 'config:obterFinancas'
  | 'config:definirFinancas'

// Só junta os dados dos repositórios; todo cálculo é do core (resumo, fluxo, projeção, simulação e limite).
export function criarHandlersDashboard(repositorios: Repositorios): Pick<Handlers, CanaisDashboard> {
  function dadosFinanceiros() {
    return {
      rendas: repositorios.renda.listar(),
      tabelasInss: repositorios.impostos.listar('INSS'),
      tabelasIrrf: repositorios.impostos.listar('IRRF'),
      dependentes: repositorios.config.ler('dependentesIrrf'),
      gastosFixos: repositorios.gastosFixos.listar(),
      parcelados: repositorios.parcelados.listar(),
    } satisfies DadosFinanceiros
  }

  function financas(): Financas {
    return {
      cdiAnual: repositorios.config.ler('cdiAnual'),
      percentualDoCdi: repositorios.config.ler('percentualDoCdi'),
      limiteParcelas: repositorios.config.ler('limiteParcelas'),
    }
  }

  return {
    'dashboard:obter': ({ competencia }) => {
      const dados = dadosFinanceiros()
      const resumo = resumoDoMes(dados, competencia)
      return {
        resumo,
        fluxo: fluxoDoMes(resumo, itensDoMes(dados, competencia)),
        projecao: projecao(dados, competencia),
        alertaLimite: alertaDeLimite(resumo, repositorios.config.ler('limiteParcelas')),
      }
    },
    // "Posso comprar?" (T-23): só lê, nada é gravado.
    'dashboard:simular': ({ competencia, compra, precoAVista }) =>
      simularCompra(dadosFinanceiros(), compra, competencia, { financas: financas(), precoAVista }),
    'dashboard:obterPersonalizacao': () => repositorios.config.ler('personalizacaoDashboard'),
    'dashboard:definirPersonalizacao': (personalizacao) => {
      repositorios.config.gravar('personalizacaoDashboard', personalizacao)
      return repositorios.config.ler('personalizacaoDashboard')
    },
    'config:obterFinancas': () => financas(),
    // As três juntas: ou grava tudo, ou nada.
    'config:definirFinancas': (novas) =>
      repositorios.transacao(() => {
        repositorios.config.gravar('cdiAnual', novas.cdiAnual)
        repositorios.config.gravar('percentualDoCdi', novas.percentualDoCdi)
        repositorios.config.gravar('limiteParcelas', novas.limiteParcelas)
        return financas()
      }),
  }
}
