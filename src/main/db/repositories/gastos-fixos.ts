import { gastoFixoSchema, novoGastoFixoSchema, type GastoFixo, type NovoGastoFixo } from '../../../shared/schemas/gastos-fixos'
import { ErroParaUsuario } from '../../erros'
import { ehErroSqlite, type Banco } from '../connection'

interface LinhaGastoFixo {
  id: number
  nome: string
  valor: number
  dia_vencimento: number
  categoria_id: number
  ativo: number
}

const COLUNAS = 'id, nome, valor, dia_vencimento, categoria_id, ativo'

function paraGastoFixo(linha: LinhaGastoFixo): GastoFixo {
  return gastoFixoSchema.parse({
    id: linha.id,
    nome: linha.nome,
    valor: linha.valor,
    diaVencimento: linha.dia_vencimento,
    categoriaId: linha.categoria_id,
    ativo: linha.ativo === 1,
  })
}

type Parametros = [string, number, number, number, number]

export function criarRepositorioGastosFixos(banco: Banco) {
  const selecionarTodos = banco.prepare<[], LinhaGastoFixo>(
    `SELECT ${COLUNAS} FROM gastos_fixos ORDER BY ativo DESC, dia_vencimento, nome`,
  )
  const inserir = banco.prepare<Parametros, LinhaGastoFixo>(
    `INSERT INTO gastos_fixos (nome, valor, dia_vencimento, categoria_id, ativo) VALUES (?, ?, ?, ?, ?) RETURNING ${COLUNAS}`,
  )
  const atualizar = banco.prepare<[...Parametros, number], LinhaGastoFixo>(
    `UPDATE gastos_fixos SET nome = ?, valor = ?, dia_vencimento = ?, categoria_id = ?, ativo = ? WHERE id = ? RETURNING ${COLUNAS}`,
  )
  const apagar = banco.prepare<[number]>('DELETE FROM gastos_fixos WHERE id = ?')

  function gravar(dados: NovoGastoFixo, executar: (parametros: Parametros) => LinhaGastoFixo | undefined): GastoFixo {
    const valido = novoGastoFixoSchema.parse(dados)
    const parametros: Parametros = [
      valido.nome,
      valido.valor,
      valido.diaVencimento,
      valido.categoriaId,
      valido.ativo ? 1 : 0,
    ]
    try {
      const linha = executar(parametros)
      if (!linha) throw new ErroParaUsuario('Gasto fixo não encontrado')
      return paraGastoFixo(linha)
    } catch (erro) {
      if (ehErroSqlite(erro, 'SQLITE_CONSTRAINT_FOREIGNKEY')) throw new ErroParaUsuario('Categoria inexistente')
      throw erro
    }
  }

  return {
    listar(): GastoFixo[] {
      return selecionarTodos.all().map(paraGastoFixo)
    },

    criar(novo: NovoGastoFixo): GastoFixo {
      return gravar(novo, (parametros) => inserir.get(...parametros))
    },

    editar(id: number, dados: NovoGastoFixo): GastoFixo {
      return gravar(dados, (parametros) => atualizar.get(...parametros, id))
    },

    excluir(id: number): void {
      apagar.run(id)
    },
  }
}

export type RepositorioGastosFixos = ReturnType<typeof criarRepositorioGastosFixos>
