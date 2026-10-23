import type { ReactNode } from 'react'
import { corSchema } from '../../../shared/schemas/comum'
import { contraste, CONTRASTE_GRAFICO, formatarRazao } from '../../../core/tema/contraste'
import { corDoToken } from '../../theme/tema'
import { Button } from '../../ui/Button'
import { CampoCor } from '../../ui/CampoCor'
import layout from '../../ui/layout.module.css'
import { MensagemErro } from '../../ui/Mensagem'
import estilos from './DashboardPage.module.css'

export interface CampoDoPainel {
  chave: string
  rotulo: string
  // Escolhida pelo usuário; sem ela, a do grupo (ramo do Sankey) ou o token do tema.
  cor: string | undefined
  token: string
  grupo?: { rotulo: string; cor: string | undefined }
}

interface PainelDeCoresProps {
  campos: CampoDoPainel[]
  erro?: string
  onVisualizar: (chave: string, cor: string) => void
  onConfirmar: (chave: string, cor: string) => void
  // Há cor gravada (inclusive de nó que não está no mês, como o Déficit).
  temCores: boolean
  onRestaurarCores: () => void
  // Ações a mais (ex.: "Restaurar layout" no Sankey).
  extras?: ReactNode
  onFechar: () => void
}

// Uma cor por campo; contraste abaixo de 3:1 sobre o card (elemento gráfico) só avisa.
export function PainelDeCores({ campos, erro, onVisualizar, onConfirmar, temCores, onRestaurarCores, extras, onFechar }: PainelDeCoresProps) {
  const card = corDoToken('--cor-superficie')
  return (
    <div className={layout.formulario}>
      <span className={layout.nota}>A cor muda na hora e é gravada ao fechar o seletor.</span>
      <div className={estilos.camposCor}>
        {campos.map(({ chave, rotulo, cor, token, grupo }) => {
          const valor = cor ?? grupo?.cor ?? corDoToken(token)
          const origem = grupo ? `como ${grupo.rotulo}` : 'do tema'
          const razao = corSchema.safeParse(valor).success && corSchema.safeParse(card).success ? contraste(valor, card) : null
          const aviso =
            razao !== null && razao < CONTRASTE_GRAFICO
              ? `${formatarRazao(razao)} sobre o card (mínimo ${formatarRazao(CONTRASTE_GRAFICO)})`
              : undefined
          return (
            <CampoCor
              key={chave}
              rotulo={cor ? rotulo : `${rotulo} (${origem})`}
              valor={valor}
              aviso={aviso}
              onAlterar={(nova) => onVisualizar(chave, nova)}
              onConfirmar={(nova) => onConfirmar(chave, nova)}
            />
          )
        })}
      </div>
      <MensagemErro texto={erro} />
      <div className={layout.acoes}>
        {temCores && (
          <Button variante="discreto" onClick={onRestaurarCores}>
            Restaurar cores
          </Button>
        )}
        {extras}
        <Button variante="discreto" onClick={onFechar}>
          Fechar
        </Button>
      </div>
    </div>
  )
}
