import { novaRendaSchema, rendaSchema, type NovaRenda, type Renda } from '../../../shared/schemas/renda'
import type { Banco } from '../connection'

interface LinhaRenda {
  id: number
  salario_bruto: number
  vigente_desde: string
}

function paraRenda(linha: LinhaRenda): Renda {
  return rendaSchema.parse({ id: linha.id, salarioBruto: linha.salario_bruto, vigenteDesde: linha.vigente_desde })
}

export function criarRepositorioRenda(banco: Banco) {
  const selecionarTodas = banco.prepare<[], LinhaRenda>(
    'SELECT id, salario_bruto, vigente_desde FROM renda ORDER BY vigente_desde DESC',
  )
  // Mesma data de vigência é correção do registro, não um novo reajuste.
  const gravar = banco.prepare<[number, string], LinhaRenda>(
    `INSERT INTO renda (salario_bruto, vigente_desde) VALUES (?, ?)
     ON CONFLICT (vigente_desde) DO UPDATE SET salario_bruto = excluded.salario_bruto
     RETURNING id, salario_bruto, vigente_desde`,
  )
  const apagar = banco.prepare<[number]>('DELETE FROM renda WHERE id = ?')

  return {
    listar(): Renda[] {
      return selecionarTodas.all().map(paraRenda)
    },

    salvar(renda: NovaRenda): Renda {
      const valida = novaRendaSchema.parse(renda)
      const linha = gravar.get(valida.salarioBruto, valida.vigenteDesde)
      if (!linha) throw new Error('Falha ao gravar renda')
      return paraRenda(linha)
    },

    excluir(id: number): void {
      apagar.run(id)
    },
  }
}

export type RepositorioRenda = ReturnType<typeof criarRepositorioRenda>
