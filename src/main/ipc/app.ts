import type { Handlers } from './index'

export const handlersApp: Pick<Handlers, 'app:ping'> = {
  'app:ping': ({ mensagem }) => ({ resposta: `pong: ${mensagem}`, recebidoEm: new Date().toISOString() }),
}
