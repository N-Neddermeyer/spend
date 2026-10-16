import { Search } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { PRODUTO_MAXIMO, PRODUTO_MINIMO, type Cotacao } from '../../../shared/schemas/cotacao'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Input } from '../../ui/Input'
import layout from '../../ui/layout.module.css'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import { AVISO_DE_CAPTCHA } from './textos'
import { useCotacao } from './useCotacao'

// Cotação avulsa, sem guardar: o resultado aparece abaixo da página (ResultadoCotacao).
interface Props {
  onResultado: (cotacao: Cotacao | undefined) => void
  // Uma busca por vez na janela oculta do Google, e um resultado por vez na tela.
  bloqueado: boolean
  onPesquisando: (pesquisando: boolean) => void
}

export function CotacaoRapida({ onResultado, bloqueado, onPesquisando }: Props) {
  const [produto, setProduto] = useState('')
  const { erro, pesquisando, cotar } = useCotacao(onResultado)
  const valido = produto.trim().length >= PRODUTO_MINIMO

  useEffect(() => onPesquisando(pesquisando), [pesquisando, onPesquisando])

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (valido && !pesquisando && !bloqueado) void cotar(produto.trim())
  }

  return (
    <Card titulo="Cotação rápida (sem salvar)" tom="violeta" icone={Search}>
      <form className={layout.formulario} onSubmit={enviar}>
        <Input
          rotulo="Produto"
          placeholder="Ex.: Brastemp BRM54JB"
          value={produto}
          maxLength={PRODUTO_MAXIMO}
          onChange={(evento) => setProduto(evento.target.value)}
        />
        <div className={layout.acoes}>
          <Button type="submit" disabled={!valido || pesquisando || bloqueado}>
            {pesquisando ? 'Pesquisando…' : 'Cotar'}
          </Button>
        </div>
        {pesquisando && <Aviso>{AVISO_DE_CAPTCHA}</Aviso>}
        <MensagemErro texto={erro} />
      </form>
    </Card>
  )
}
