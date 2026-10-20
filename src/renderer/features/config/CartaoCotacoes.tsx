import { History } from 'lucide-react'
import { useCallback, useState, type FormEvent } from 'react'
import { formatarPontosBase, parsePercentual } from '../../../core/percentual'
import { avisosDeCotacaoSchema, type AvisosDeCotacao } from '../../../shared/schemas/wishlist'
import { chamar, mensagemDeErro } from '../../app/api'
import { useCarregar } from '../../app/useCarregar'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Input } from '../../ui/Input'
import layout from '../../ui/layout.module.css'
import { Aviso, MensagemErro } from '../../ui/Mensagem'

function Formulario({ avisos, onSalvar }: { avisos: AvisosDeCotacao; onSalvar: (novos: AvisosDeCotacao) => Promise<unknown> }) {
  const [campos, setCampos] = useState({
    dias: String(avisos.diasParaRecotar),
    queda: formatarPontosBase(avisos.quedaMinima, false),
  })
  const [erro, setErro] = useState<string>()
  const [salvo, setSalvo] = useState(false)

  // Editar de novo apaga o "Salvo." da vez anterior.
  function alterarCampo(nome: keyof typeof campos, valor: string) {
    setCampos((anteriores) => ({ ...anteriores, [nome]: valor }))
    setSalvo(false)
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault()
    setSalvo(false)
    let quedaMinima: number
    try {
      quedaMinima = parsePercentual(campos.queda)
    } catch {
      setErro('Use percentuais como 10 ou 7,5 (até 2 casas, com vírgula).')
      return
    }
    // As mesmas faixas que o main confere, com a mensagem em português.
    const dias = /^\d{1,3}$/.test(campos.dias.trim()) ? Number(campos.dias.trim()) : Number.NaN
    const validados = avisosDeCotacaoSchema.safeParse({ diasParaRecotar: dias, quedaMinima })
    if (!validados.success) {
      setErro('Os dias vão de 1 a 365 e a queda de 0,01% a 100%.')
      return
    }
    try {
      await onSalvar(validados.data)
      setErro(undefined)
      setSalvo(true)
    } catch (falha) {
      setErro(mensagemDeErro(falha))
    }
  }

  return (
    <form className={layout.formulario} onSubmit={salvar}>
      <span className={layout.nota}>
        Na Wishlist e no Dashboard: avisa quando a última cotação de um item desejado tem esse número de dias (a re-cotação só roda
        pelo botão “Re-cotar agora”, com o assistente respondendo) e quando a mediana cai mais que esse percentual contra a cotação
        anterior.
      </span>
      <div className={layout.linha}>
        <Input
          rotulo="Cotação defasada a partir de (dias)"
          inputMode="numeric"
          value={campos.dias}
          onChange={(evento) => alterarCampo('dias', evento.target.value)}
          required
        />
        <Input
          rotulo="Alerta de queda acima de (%)"
          inputMode="decimal"
          value={campos.queda}
          onChange={(evento) => alterarCampo('queda', evento.target.value)}
          required
        />
      </div>
      <MensagemErro texto={erro} />
      {salvo && <Aviso>Salvo.</Aviso>}
      <div className={layout.acoes}>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}

// Cotação defasada e alerta de queda (T-25).
export function CartaoCotacoes() {
  const carregar = useCallback(() => chamar('config:obterAvisosDeCotacao', {}), [])
  const { dados, erro, alterar } = useCarregar(carregar)
  return (
    <Card titulo="Re-cotação" tom="violeta" icone={History}>
      <MensagemErro texto={erro} />
      {dados && (
        <Formulario avisos={dados} onSalvar={(novos) => alterar(chamar('config:definirAvisosDeCotacao', novos))} />
      )}
    </Card>
  )
}
