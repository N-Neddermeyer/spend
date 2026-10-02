import { useState } from 'react'
import { Button } from './Button'
import estilos from './BotaoExcluir.module.css'

interface BotaoExcluirProps {
  onConfirmar: () => void
}

// Confirmação dentro da página: o window.confirm nativo do Electron no Windows
// deixa os campos sem receber teclado depois de fechado (regra no-alert no ESLint).
export function BotaoExcluir({ onConfirmar }: BotaoExcluirProps) {
  const [confirmando, setConfirmando] = useState(false)

  if (!confirmando)
    return (
      <Button variante="discreto" onClick={() => setConfirmando(true)}>
        Excluir
      </Button>
    )

  return (
    <span className={estilos.confirmacao}>
      <Button
        onClick={() => {
          setConfirmando(false)
          onConfirmar()
        }}
      >
        Confirmar exclusão
      </Button>
      <Button variante="discreto" onClick={() => setConfirmando(false)}>
        Cancelar
      </Button>
    </span>
  )
}
