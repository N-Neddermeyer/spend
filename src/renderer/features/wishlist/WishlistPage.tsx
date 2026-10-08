import { Search } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { PRODUTO_MAXIMO, PRODUTO_MINIMO } from '../../../shared/schemas/cotacao'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Input } from '../../ui/Input'
import layout from '../../ui/layout.module.css'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import { Pagina } from '../../ui/Pagina'
import { ResultadoCotacao } from './ResultadoCotacao'
import { useCotacao } from './useCotacao'

export default function WishlistPage() {
  const [produto, setProduto] = useState('')
  const { cotacao, erro, pesquisando, cotar } = useCotacao()
  const valido = produto.trim().length >= PRODUTO_MINIMO

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (valido && !pesquisando) void cotar(produto.trim())
  }

  return (
    <Pagina titulo="Wishlist">
      <Card titulo="Cotar preço" tom="violeta" icone={Search}>
        <form className={layout.formulario} onSubmit={enviar}>
          <Input
            rotulo="Produto"
            placeholder="Ex.: Brastemp BRM54JB ou geladeira frost free 400 litros"
            value={produto}
            maxLength={PRODUTO_MAXIMO}
            onChange={(evento) => setProduto(evento.target.value)}
          />
          <div className={layout.acoes}>
            <Button type="submit" disabled={!valido || pesquisando}>
              {pesquisando ? 'Pesquisando…' : 'Cotar'}
            </Button>
          </div>
          {pesquisando && (
            <Aviso>
              Pesquisando no Google Shopping. Se abrir uma janela pedindo para confirmar que você não é um robô, conclua a
              verificação nela.
            </Aviso>
          )}
        </form>
      </Card>
      <MensagemErro texto={erro} />
      {cotacao && <ResultadoCotacao cotacao={cotacao} />}
    </Pagina>
  )
}
