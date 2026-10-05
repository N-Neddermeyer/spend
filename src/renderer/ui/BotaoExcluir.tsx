import { BotaoConfirmar } from './BotaoConfirmar'

export function BotaoExcluir({ onConfirmar }: { onConfirmar: () => void }) {
  return <BotaoConfirmar rotulo="Excluir" rotuloConfirmar="Confirmar exclusão" onConfirmar={onConfirmar} />
}
