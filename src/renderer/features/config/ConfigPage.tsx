import { KeyRound } from 'lucide-react'
import { useCallback, useState, type FormEvent } from 'react'
import { chamar, mensagemDeErro } from '../../app/api'
import { useCarregar } from '../../app/useCarregar'
import { BotaoConfirmar } from '../../ui/BotaoConfirmar'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Input } from '../../ui/Input'
import layout from '../../ui/layout.module.css'
import { MensagemErro } from '../../ui/Mensagem'
import { Pagina } from '../../ui/Pagina'

function TokenApify() {
  const carregar = useCallback(() => chamar('config:obterApify', {}), [])
  const { dados, erro, alterar } = useCarregar(carregar)
  const [token, setToken] = useState('')
  const [erroAcao, setErroAcao] = useState<string>()

  async function definir(novo: string | null) {
    try {
      await alterar(chamar('config:definirTokenApify', { token: novo }))
      setToken('')
      setErroAcao(undefined)
    } catch (falha) {
      setErroAcao(mensagemDeErro(falha))
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (token.trim()) void definir(token.trim())
  }

  return (
    <Card titulo="Busca de preços: reserva (Apify)" tom="ceu" icone={KeyRound}>
      <form className={layout.formulario} onSubmit={enviar}>
        <span className={layout.nota}>
          A cotação usa o Google Shopping direto, de graça. Se ele falhar (por exemplo, captcha não resolvido), a busca
          reserva usa a Apify: cerca de US$ 0,02 por cotação, coberto pelo plano grátis de US$ 5 por mês. O token fica
          guardado criptografado neste computador.
        </span>
        <MensagemErro texto={erro ?? erroAcao} />
        <p>{dados?.tokenConfigurado ? 'Token configurado.' : 'Nenhum token configurado.'}</p>
        <Input
          rotulo={dados?.tokenConfigurado ? 'Trocar token' : 'Token da Apify'}
          type="password"
          autoComplete="off"
          placeholder="apify_api_…"
          value={token}
          onChange={(evento) => setToken(evento.target.value)}
        />
        <span className={layout.nota}>Crie em console.apify.com → Settings → API &amp; Integrations.</span>
        <div className={layout.acoes}>
          <Button type="submit" disabled={!token.trim()}>
            Salvar
          </Button>
          {dados?.tokenConfigurado && (
            <BotaoConfirmar rotulo="Remover token" rotuloConfirmar="Confirmar remoção" onConfirmar={() => void definir(null)} />
          )}
        </div>
      </form>
    </Card>
  )
}

export default function ConfigPage() {
  return (
    <Pagina titulo="Configurações">
      <TokenApify />
    </Pagina>
  )
}
