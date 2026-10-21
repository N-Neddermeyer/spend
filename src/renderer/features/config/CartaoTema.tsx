import { Palette } from 'lucide-react'
import { useCallback, useState } from 'react'
import { TEMAS, type Tema } from '../../../shared/schemas/tema'
import { chamar, mensagemDeErro } from '../../app/api'
import { useCarregar } from '../../app/useCarregar'
import { aplicarTema } from '../../theme/tema'
import { Card } from '../../ui/Card'
import { MensagemErro } from '../../ui/Mensagem'
import estilos from './CartaoTema.module.css'

const ROTULO: Record<Tema, string> = { padrao: 'Padrão', claro: 'Claro', escuro: 'Escuro' }
const DESCRICAO: Record<Tema, string> = {
  padrao: 'Verde-petróleo escuro, o original do app.',
  claro: 'Brancos, cinzas claros e verde quase branco.',
  escuro: 'Cinzas neutros, como o modo escuro de outros apps.',
}

// Tema do app (T-26, D45): três opções prontas, com contraste AA conferido em teste.
export function CartaoTema() {
  const carregar = useCallback(() => chamar('config:obterTema', {}), [])
  const { dados, erro: erroAoCarregar, alterar } = useCarregar(carregar)
  const [erro, setErro] = useState<string>()

  // Aplica na hora; se não gravar, volta ao tema salvo e avisa.
  async function escolher(tema: Tema) {
    aplicarTema(tema)
    try {
      await alterar(chamar('config:definirTema', { tema }))
      setErro(undefined)
    } catch (falha) {
      if (dados) aplicarTema(dados)
      setErro(`O tema não foi salvo: ${mensagemDeErro(falha)}`)
    }
  }

  return (
    <Card titulo="Tema" tom="rosa" icone={Palette}>
      <MensagemErro texto={erro ?? erroAoCarregar} />
      <div className={estilos.opcoes} role="radiogroup" aria-label="Tema do app">
        {TEMAS.map((tema) => (
          <button
            key={tema}
            type="button"
            role="radio"
            aria-checked={dados === tema}
            className={estilos.opcao}
            onClick={() => void escolher(tema)}
          >
            {/* A prévia aplica o tema só nela (data-tema sem :root em tokens.css). */}
            <span className={estilos.previa} data-tema={tema} aria-hidden>
              <span className={estilos.previaCard}>
                <span className={estilos.previaTexto} />
                <span className={estilos.previaAcentos}>
                  <span data-tom="ciano" />
                  <span data-tom="menta" />
                  <span data-tom="ambar" />
                  <span data-tom="rosa" />
                </span>
              </span>
            </span>
            <span className={estilos.nome}>{ROTULO[tema]}</span>
            <span className={estilos.descricao}>{DESCRICAO[tema]}</span>
          </button>
        ))}
      </div>
    </Card>
  )
}
