import { randomUUID } from 'node:crypto'
import type { ClienteOllama } from './ollama'
import { proximoPasso, type Passo, type Turno } from './etapas/desambiguacao'

// Conversas de desambiguação guardadas no main (T-19): o renderer só manda o id e a
// resposta, então a contagem de perguntas (D36) não depende de quem chama.
export class ConversaInexistente extends Error {
  constructor() {
    super('Esta conversa já terminou ou expirou. Comece de novo.')
    this.name = 'ConversaInexistente'
  }
}

// Duas respostas ao mesmo tempo para a mesma conversa: a segunda é recusada.
export class ConversaOcupada extends Error {
  constructor() {
    super('Aguarde a resposta anterior do assistente.')
    this.name = 'ConversaOcupada'
  }
}

const MAXIMO_ABERTAS = 20

// A pergunta fica no histórico no mesmo JSON que o modelo devolveu, como no prompt.
function turnoDoAgente(passo: Passo): Turno {
  return { de: 'agente', texto: JSON.stringify({ s: 'q', t: passo.texto }) }
}

export function criarConversas(opcoes: { maximoAbertas?: number; gerarId?: () => string; proximo?: typeof proximoPasso } = {}) {
  const maximoAbertas = opcoes.maximoAbertas ?? MAXIMO_ABERTAS
  const gerarId = opcoes.gerarId ?? randomUUID
  const proximo = opcoes.proximo ?? proximoPasso
  // O Map guarda a ordem de criação: a primeira chave é a conversa mais antiga.
  const abertas = new Map<string, Turno[]>()
  const ocupadas = new Set<string>()

  function guardar(id: string, conversa: Turno[]): void {
    while (abertas.size >= maximoAbertas) {
      const maisAntiga = abertas.keys().next()
      if (maisAntiga.done) break
      abertas.delete(maisAntiga.value)
    }
    abertas.set(id, conversa)
  }

  return {
    async iniciar(cliente: ClienteOllama, produto: string): Promise<{ id: string; passo: Passo }> {
      const conversa: Turno[] = [{ de: 'usuario', texto: produto }]
      const passo = await proximo(cliente, conversa)
      const id = gerarId()
      // Produto já específico: a consulta sai na 1ª chamada e nada fica aberto.
      if (passo.tipo === 'pergunta') guardar(id, [...conversa, turnoDoAgente(passo)])
      return { id, passo }
    },

    async responder(cliente: ClienteOllama, id: string, resposta: string): Promise<{ passo: Passo }> {
      const conversa = abertas.get(id)
      if (!conversa) throw new ConversaInexistente()
      if (ocupadas.has(id)) throw new ConversaOcupada()
      ocupadas.add(id)
      try {
        // Só grava a resposta depois do passo dar certo: se o Ollama falhar, a mesma resposta pode ser reenviada.
        const comResposta: Turno[] = [...conversa, { de: 'usuario', texto: resposta }]
        const passo = await proximo(cliente, comResposta)
        if (passo.tipo === 'consulta') abertas.delete(id)
        // Se a conversa foi descartada (limite) durante a chamada, não volta a ser aberta.
        else if (abertas.get(id) === conversa) abertas.set(id, [...comResposta, turnoDoAgente(passo)])
        return { passo }
      } finally {
        ocupadas.delete(id)
      }
    },
  }
}

export type Conversas = ReturnType<typeof criarConversas>
