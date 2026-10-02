import { chaveDeNome, compararNomes } from '../../../core/texto'
import { categoriaSchema, novaCategoriaSchema, type Categoria, type NovaCategoria } from '../../../shared/schemas/gastos-fixos'
import { ErroParaUsuario } from '../../erros'
import { ehErroSqlite, type Banco } from '../connection'

export function criarRepositorioCategorias(banco: Banco) {
  const selecionarTodas = banco.prepare<[], Categoria>('SELECT id, nome, cor FROM categorias')
  const inserir = banco.prepare<[string, string, string | null], Categoria>(
    'INSERT INTO categorias (nome, nome_chave, cor) VALUES (?, ?, ?) RETURNING id, nome, cor',
  )
  const atualizar = banco.prepare<[string, string, string | null, number], Categoria>(
    'UPDATE categorias SET nome = ?, nome_chave = ?, cor = ? WHERE id = ? RETURNING id, nome, cor',
  )
  const contarUsos = banco.prepare<[number], { usos: number }>(
    'SELECT count(*) AS usos FROM gastos_fixos WHERE categoria_id = ?',
  )
  const apagar = banco.prepare<[number]>('DELETE FROM categorias WHERE id = ?')

  function gravar(dados: NovaCategoria, executar: (nome: string, chave: string, cor: string | null) => unknown): Categoria {
    const { nome, cor } = novaCategoriaSchema.parse(dados)
    try {
      const linha = executar(nome, chaveDeNome(nome), cor)
      if (!linha) throw new ErroParaUsuario('Categoria não encontrada')
      return categoriaSchema.parse(linha)
    } catch (erro) {
      if (ehErroSqlite(erro, 'SQLITE_CONSTRAINT_UNIQUE')) throw new ErroParaUsuario(`Já existe a categoria "${nome}"`)
      throw erro
    }
  }

  return {
    listar(): Categoria[] {
      return selecionarTodas
        .all()
        .map((linha) => categoriaSchema.parse(linha))
        .sort((a, b) => compararNomes(a.nome, b.nome))
    },

    criar(nova: NovaCategoria): Categoria {
      return gravar(nova, (nome, chave, cor) => inserir.get(nome, chave, cor))
    },

    editar(id: number, dados: NovaCategoria): Categoria {
      return gravar(dados, (nome, chave, cor) => atualizar.get(nome, chave, cor, id))
    },

    excluir(id: number): void {
      const usos = contarUsos.get(id)?.usos ?? 0
      if (usos > 0) throw new ErroParaUsuario(`Categoria em uso por ${usos} gasto(s) fixo(s); mude-os antes de excluir`)
      apagar.run(id)
    },
  }
}

export type RepositorioCategorias = ReturnType<typeof criarRepositorioCategorias>
