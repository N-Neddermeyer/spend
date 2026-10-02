import { totalMensalGastosFixos } from '../../core/gastos-fixos/gastos-fixos'
import type { RepositorioCategorias } from '../db/repositories/categorias'
import type { RepositorioGastosFixos } from '../db/repositories/gastos-fixos'
import type { Handlers } from './index'

type CanaisGastosFixos = 'gastosFixos:listar' | 'gastosFixos:salvar' | 'gastosFixos:excluir' | 'categorias:criar'

interface Repositorios {
  gastosFixos: RepositorioGastosFixos
  categorias: RepositorioCategorias
}

export function criarHandlersGastosFixos({ gastosFixos, categorias }: Repositorios): Pick<Handlers, CanaisGastosFixos> {
  return {
    'gastosFixos:listar': () => {
      const gastos = gastosFixos.listar()
      return { gastos, categorias: categorias.listar(), totalMensal: totalMensalGastosFixos(gastos) }
    },
    'gastosFixos:salvar': ({ id, ...dados }) => (id === undefined ? gastosFixos.criar(dados) : gastosFixos.editar(id, dados)),
    'gastosFixos:excluir': ({ id }) => {
      gastosFixos.excluir(id)
      return {}
    },
    'categorias:criar': (nova) => categorias.criar(nova),
  }
}
