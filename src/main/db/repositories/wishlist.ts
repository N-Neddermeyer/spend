import {
  cotacaoSalvaSchema,
  especificacaoSchema,
  itemWishlistSchema,
  novaCotacaoValidaSchema,
  novoItemWishlistSchema,
  type CotacaoSalva,
  type Especificacao,
  type ItemWishlist,
  type NovaCotacaoSalva,
  type NovoItemWishlist,
  type StatusWishlist,
} from '../../../shared/schemas/wishlist'
import { ErroParaUsuario } from '../../erros'
import type { Banco } from '../connection'

interface LinhaItem {
  id: number
  item: string
  prioridade: string
  prazo_desejado: string | null
  status: string
  especificacao: string | null
  criado_em: string
}

interface LinhaCotacao {
  id: number
  wishlist_id: number
  consulta: string
  fonte: string
  minimo: number
  media: number
  mediana: number
  maximo: number
  fontes: string
  modelo: string | null
  baixa_confianca: number
  consultado_em: string
}

const COLUNAS_ITEM = 'id, item, prioridade, prazo_desejado, status, especificacao, criado_em'
const COLUNAS_COTACAO =
  'id, wishlist_id, consulta, fonte, minimo, media, mediana, maximo, fontes, modelo, baixa_confianca, consultado_em'
// Desejados primeiro; dentro do status, prioridade, prazo mais próximo (sem prazo por último) e nome.
const ORDEM = `ORDER BY CASE status WHEN 'desejado' THEN 0 WHEN 'comprado' THEN 1 ELSE 2 END,
  CASE prioridade WHEN 'alta' THEN 0 WHEN 'media' THEN 1 ELSE 2 END,
  prazo_desejado IS NULL, prazo_desejado, item COLLATE NOCASE`

// especificacao e fontes são JSON: validados com zod na leitura (aceite da T-17).
function paraItem(linha: LinhaItem): ItemWishlist {
  return itemWishlistSchema.parse({
    id: linha.id,
    item: linha.item,
    prioridade: linha.prioridade,
    prazoDesejado: linha.prazo_desejado,
    status: linha.status,
    especificacao: linha.especificacao === null ? null : JSON.parse(linha.especificacao),
    criadoEm: linha.criado_em,
  })
}

function paraCotacao(linha: LinhaCotacao): CotacaoSalva {
  return cotacaoSalvaSchema.parse({
    id: linha.id,
    wishlistId: linha.wishlist_id,
    consulta: linha.consulta,
    fonte: linha.fonte,
    minimo: linha.minimo,
    media: linha.media,
    mediana: linha.mediana,
    maximo: linha.maximo,
    ofertas: JSON.parse(linha.fontes),
    modelo: linha.modelo,
    baixaConfianca: linha.baixa_confianca === 1,
    consultadoEm: linha.consultado_em,
  })
}

type ParametrosItem = [string, string, string | null, string, string | null]

export function criarRepositorioWishlist(banco: Banco, agora: () => Date = () => new Date()) {
  const selecionarTodos = banco.prepare<[], LinhaItem>(`SELECT ${COLUNAS_ITEM} FROM wishlist ${ORDEM}`)
  const selecionarPorStatus = banco.prepare<[string], LinhaItem>(`SELECT ${COLUNAS_ITEM} FROM wishlist WHERE status = ? ${ORDEM}`)
  const selecionarUm = banco.prepare<[number], LinhaItem>(`SELECT ${COLUNAS_ITEM} FROM wishlist WHERE id = ?`)
  const inserir = banco.prepare<[...ParametrosItem, string], LinhaItem>(
    `INSERT INTO wishlist (item, prioridade, prazo_desejado, status, especificacao, criado_em)
     VALUES (?, ?, ?, ?, ?, ?) RETURNING ${COLUNAS_ITEM}`,
  )
  const atualizar = banco.prepare<[...ParametrosItem, number], LinhaItem>(
    `UPDATE wishlist SET item = ?, prioridade = ?, prazo_desejado = ?, status = ?, especificacao = ?
     WHERE id = ? RETURNING ${COLUNAS_ITEM}`,
  )
  const apagar = banco.prepare<[number]>('DELETE FROM wishlist WHERE id = ?')
  // Só um item desejado vira comprado (D38); a condição no UPDATE evita comprar duas vezes.
  const marcarComprado = banco.prepare<[number], LinhaItem>(
    `UPDATE wishlist SET status = 'comprado' WHERE id = ? AND status = 'desejado' RETURNING ${COLUNAS_ITEM}`,
  )
  const gravarEspecificacao = banco.prepare<[string | null, number], LinhaItem>(
    `UPDATE wishlist SET especificacao = ? WHERE id = ? RETURNING ${COLUNAS_ITEM}`,
  )

  const inserirCotacao = banco.prepare<
    [number, string, string, number, number, number, number, string, string | null, number, string],
    LinhaCotacao
  >(
    `INSERT INTO cotacoes (wishlist_id, consulta, fonte, minimo, media, mediana, maximo, fontes, modelo, baixa_confianca, consultado_em)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING ${COLUNAS_COTACAO}`,
  )
  // A mais recente de cada item (maior id em caso de mesmo horário).
  const selecionarUltimas = banco.prepare<[], LinhaCotacao>(
    `SELECT ${COLUNAS_COTACAO} FROM cotacoes c WHERE id = (
       SELECT id FROM cotacoes WHERE wishlist_id = c.wishlist_id ORDER BY consultado_em DESC, id DESC LIMIT 1)`,
  )
  // A penúltima de cada item, para o alerta de queda (T-25).
  const selecionarAnteriores = banco.prepare<[], LinhaCotacao>(
    `SELECT ${COLUNAS_COTACAO} FROM cotacoes c WHERE id = (
       SELECT id FROM cotacoes WHERE wishlist_id = c.wishlist_id ORDER BY consultado_em DESC, id DESC LIMIT 1 OFFSET 1)`,
  )
  const selecionarDoItem = banco.prepare<[number], LinhaCotacao>(
    `SELECT ${COLUNAS_COTACAO} FROM cotacoes WHERE wishlist_id = ? ORDER BY consultado_em DESC, id DESC`,
  )

  function parametros(dados: NovoItemWishlist): ParametrosItem {
    const valido = novoItemWishlistSchema.parse(dados)
    return [
      valido.item,
      valido.prioridade,
      valido.prazoDesejado,
      valido.status,
      valido.especificacao === null ? null : JSON.stringify(valido.especificacao),
    ]
  }

  function encontrado(linha: LinhaItem | undefined): ItemWishlist {
    if (!linha) throw new ErroParaUsuario('Item da wishlist não encontrado')
    return paraItem(linha)
  }

  return {
    listar(status?: StatusWishlist): ItemWishlist[] {
      return (status ? selecionarPorStatus.all(status) : selecionarTodos.all()).map(paraItem)
    },

    obter(id: number): ItemWishlist {
      return encontrado(selecionarUm.get(id))
    },

    criar(novo: NovoItemWishlist): ItemWishlist {
      // Data local do computador (como em renderer/app/datas.ts), não a de UTC.
      const hoje = agora().toLocaleDateString('sv-SE')
      return encontrado(inserir.get(...parametros(novo), hoje))
    },

    editar(id: number, dados: NovoItemWishlist): ItemWishlist {
      return encontrado(atualizar.get(...parametros(dados), id))
    },

    excluir(id: number): void {
      apagar.run(id)
    },

    // Parte do fluxo de compra (T-22), que cria o parcelado na mesma transação.
    marcarComprado(id: number): ItemWishlist {
      const linha = marcarComprado.get(id)
      if (linha) return paraItem(linha)
      encontrado(selecionarUm.get(id))
      throw new ErroParaUsuario('Só itens desejados podem ser marcados como comprados.')
    },

    // Só o agente (T-19) define a especificação; a edição pelo formulário mantém a gravada.
    definirEspecificacao(id: number, especificacao: Especificacao | null): ItemWishlist {
      const valida = especificacao === null ? null : JSON.stringify(especificacaoSchema.parse(especificacao))
      return encontrado(gravarEspecificacao.get(valida, id))
    },

    registrarCotacao(wishlistId: number, nova: NovaCotacaoSalva): CotacaoSalva {
      const valida = novaCotacaoValidaSchema.parse(nova)
      encontrado(selecionarUm.get(wishlistId))
      const linha = inserirCotacao.get(
        wishlistId,
        valida.consulta,
        valida.fonte,
        valida.minimo,
        valida.media,
        valida.mediana,
        valida.maximo,
        JSON.stringify(valida.ofertas),
        valida.modelo,
        valida.baixaConfianca ? 1 : 0,
        agora().toISOString(),
      )
      if (!linha) throw new Error('Cotação não foi gravada')
      return paraCotacao(linha)
    },

    ultimasCotacoes(): Map<number, CotacaoSalva> {
      return new Map(selecionarUltimas.all().map((linha) => [linha.wishlist_id, paraCotacao(linha)]))
    },

    cotacoesAnteriores(): Map<number, CotacaoSalva> {
      return new Map(selecionarAnteriores.all().map((linha) => [linha.wishlist_id, paraCotacao(linha)]))
    },

    cotacoesDoItem(wishlistId: number): CotacaoSalva[] {
      return selecionarDoItem.all(wishlistId).map(paraCotacao)
    },
  }
}

export type RepositorioWishlist = ReturnType<typeof criarRepositorioWishlist>
