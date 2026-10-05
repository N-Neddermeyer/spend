import { useState } from 'react'
import { Button } from './Button'
import estilos from './BotaoConfirmar.module.css'

interface BotaoConfirmarProps {
  rotulo: string
  rotuloConfirmar: string
  onConfirmar: () => void
}

// Confirmação dentro da página: o window.confirm nativo do Electron no Windows
// deixa os campos sem receber teclado depois de fechado (regra no-alert no ESLint).
export function BotaoConfirmar({ rotulo, rotuloConfirmar, onConfirmar }: BotaoConfirmarProps) {
  const [confirmando, setConfirmando] = useState(false)

  if (!confirmando)
    return (
      <Button variante="discreto" onClick={() => setConfirmando(true)}>
        {rotulo}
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
        {rotuloConfirmar}
      </Button>
      <Button variante="discreto" onClick={() => setConfirmando(false)}>
        Cancelar
      </Button>
    </span>
  )
}
