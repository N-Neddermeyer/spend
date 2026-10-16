import { Bot } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { TANTO_FAZ } from '../../../shared/schemas/agente'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Input } from '../../ui/Input'
import layout from '../../ui/layout.module.css'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import type { Assistente } from './useAssistente'
import estilos from './WishlistPage.module.css'

const MAXIMO_RESPOSTA = 120

// `bloqueado`: outra cotação em andamento; a última resposta dispara a cotação deste item.
export function AssistenteCotacao({ assistente, bloqueado }: { assistente: Assistente; bloqueado: boolean }) {
  const [resposta, setResposta] = useState('')
  const { conversa, aguardando, erro } = assistente
  if (!conversa) return null
  const ocupado = aguardando || bloqueado

  function enviar(texto: string) {
    if (!texto.trim() || ocupado) return
    void assistente.responder(texto.trim()).then((deuCerto) => deuCerto && setResposta(''))
  }

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault()
    enviar(resposta)
  }

  return (
    <Card titulo={`Refinar “${conversa.item.item}”`} tom="violeta" icone={Bot}>
      <div className={layout.formulario}>
        <span className={layout.nota}>
          O assistente pergunta o que muda o preço (no máximo 3 perguntas). Responda ou use “tanto faz”.
        </span>
        {conversa.turnos.length > 0 && (
          <ol className={estilos.conversa}>
            {conversa.turnos.map((turno, posicao) => (
              <li key={posicao} className={turno.de === 'assistente' ? estilos.doAssistente : estilos.doUsuario}>
                {turno.texto}
              </li>
            ))}
          </ol>
        )}
        {aguardando && <Aviso>O assistente está pensando…</Aviso>}
        <MensagemErro texto={erro} />
        {conversa.pergunta && (
          <form className={layout.formulario} onSubmit={aoEnviar}>
            <Input
              rotulo="Sua resposta"
              value={resposta}
              maxLength={MAXIMO_RESPOSTA}
              autoFocus
              onChange={(evento) => setResposta(evento.target.value)}
            />
            <div className={layout.acoes}>
              <Button type="submit" disabled={!resposta.trim() || ocupado}>
                Responder
              </Button>
              <Button variante="discreto" disabled={ocupado} onClick={() => enviar(TANTO_FAZ)}>
                Tanto faz
              </Button>
            </div>
          </form>
        )}
        {conversa.consulta && (
          <p>
            Busca definida: <strong>{conversa.consulta}</strong>. A cotação usa essa busca a partir de agora.
          </p>
        )}
        <div className={layout.acoes}>
          <Button variante="discreto" onClick={assistente.fechar}>
            {conversa.consulta ? 'Fechar' : 'Cancelar'}
          </Button>
        </div>
      </div>
    </Card>
  )
}
