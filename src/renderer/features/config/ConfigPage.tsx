import { Bot, KeyRound } from 'lucide-react'
import { useCallback } from 'react'
import type { StatusAgente } from '../../../shared/schemas/agente'
import { chamar } from '../../app/api'
import { useCarregar } from '../../app/useCarregar'
import { Pagina } from '../../ui/Pagina'
import { CartaoCotacoes } from './CartaoCotacoes'
import { CartaoFinancas } from './CartaoFinancas'
import { CartaoSegredo } from './CartaoSegredo'
import { CartaoTema } from './CartaoTema'
import estilos from './ConfigPage.module.css'

function situacaoDoAgente(status?: StatusAgente): string {
  if (!status) return 'Verificando conexão…'
  if (status.ok) return `Conectado ao Ollama com o modelo ${status.modelo}.`
  return status.motivo ?? 'Ollama indisponível.'
}

function ChaveOllama() {
  const carregar = useCallback(() => chamar('agente:status', {}), [])
  const { dados, erro, alterar } = useCarregar(carregar)
  return (
    <CartaoSegredo
      titulo="Assistente de cotação (Ollama Cloud)"
      tom="violeta"
      icone={Bot}
      descricao="O assistente faz até 3 perguntas para deixar a busca de preço mais precisa. A chave fica guardada criptografada neste computador."
      rotulo="Chave do Ollama"
      placeholder="Cole a chave da API"
      ondeObter="Crie em ollama.com → Settings → Keys."
      situacao={situacaoDoAgente(dados)}
      configurado={dados?.chaveConfigurada ?? false}
      erro={erro}
      definir={(chave) => alterar(chamar('config:definirChaveOllama', { chave }))}
    />
  )
}

function TokenApify() {
  const carregar = useCallback(() => chamar('config:obterApify', {}), [])
  const { dados, erro, alterar } = useCarregar(carregar)
  return (
    <CartaoSegredo
      titulo="Busca de preços: reserva (Apify)"
      tom="ceu"
      icone={KeyRound}
      descricao="A cotação usa o Google Shopping direto, de graça. Se ele falhar (por exemplo, captcha não resolvido), a busca reserva usa a Apify: cerca de US$ 0,02 por cotação, coberto pelo plano grátis de US$ 5 por mês. O token fica guardado criptografado neste computador."
      rotulo="Token da Apify"
      placeholder="apify_api_…"
      ondeObter="Crie em console.apify.com → Settings → API & Integrations."
      situacao={dados?.tokenConfigurado ? 'Token configurado.' : 'Nenhum token configurado.'}
      configurado={dados?.tokenConfigurado ?? false}
      erro={erro}
      definir={(token) => alterar(chamar('config:definirTokenApify', { token }))}
    />
  )
}

export default function ConfigPage() {
  return (
    <Pagina titulo="Configurações">
      <div className={estilos.coluna}>
        <CartaoTema />
        <CartaoFinancas />
        <CartaoCotacoes />
        <ChaveOllama />
        <TokenApify />
      </div>
    </Pagina>
  )
}
