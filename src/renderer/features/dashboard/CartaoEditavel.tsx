import { Settings } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Card } from '../../ui/Card'
import estilos from './DashboardPage.module.css'

interface CartaoEditavelProps {
  titulo: string
  // Conteúdo da engrenagem; recebe como fechar.
  painel: (fechar: () => void) => ReactNode
  children: ReactNode
}

// Card de gráfico com a engrenagem no canto (T-26): aparece com o mouse em cima, ao clicar
// no gráfico ou com o foco, e abre o painel de edição embaixo do gráfico.
export function CartaoEditavel({ titulo, painel, children }: CartaoEditavelProps) {
  const [aberto, setAberto] = useState(false)
  const [clicado, setClicado] = useState(false)
  const engrenagem = (
    <button
      type="button"
      className={estilos.engrenagem}
      aria-label={`Editar cores de “${titulo}”`}
      aria-expanded={aberto}
      title="Editar cores"
      onClick={() => setAberto((anterior) => !anterior)}
    >
      <Settings aria-hidden />
    </button>
  )
  return (
    <div onPointerDown={() => setClicado(true)} onMouseLeave={() => setClicado(false)}>
      <Card titulo={titulo} acao={engrenagem} acaoVisivel={clicado || aberto}>
        {children}
        {aberto && <div className={estilos.painelCores}>{painel(() => setAberto(false))}</div>}
      </Card>
    </div>
  )
}
