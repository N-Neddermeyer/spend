import { criarClienteOllama, type ClienteOllama } from '../../agent/ollama'
import type { Segredo } from '../cofre'
import type { RepositorioConfig } from '../db/repositories/config'
import type { Handlers } from './index'

type CanaisAgente = 'agente:status' | 'config:definirChaveOllama'

interface Dependencias {
  config: RepositorioConfig
  chaveOllama: Segredo
  buscar?: typeof fetch
}

// Montado a cada uso: chave, URL ou modelo trocados em Configurações valem na hora.
export function clienteOllamaAtual({ config, chaveOllama, buscar }: Dependencias): ClienteOllama {
  return criarClienteOllama(
    { url: config.ler('ollamaUrl'), chave: chaveOllama.ler(), modelo: config.ler('ollamaModelo') },
    buscar,
  )
}

export function criarHandlersAgente(dependencias: Dependencias): Pick<Handlers, CanaisAgente> {
  return {
    'agente:status': async () => {
      const cliente = clienteOllamaAtual(dependencias)
      const status = await cliente.verificar()
      return {
        modelo: cliente.modelo,
        chaveConfigurada: dependencias.chaveOllama.ler() !== null,
        ok: status.ok,
        motivo: status.ok ? null : status.motivo,
      }
    },
    'config:definirChaveOllama': ({ chave }) => {
      dependencias.chaveOllama.gravar(chave)
      return {}
    },
  }
}
