import { Landmark } from 'lucide-react'
import { useCallback, useState, type FormEvent } from 'react'
import { formatarPontosBase, parsePercentual } from '../../../core/percentual'
import { financasSchema, type Financas } from '../../../shared/schemas/simulacao'
import { chamar, mensagemDeErro } from '../../app/api'
import { useCarregar } from '../../app/useCarregar'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Input } from '../../ui/Input'
import layout from '../../ui/layout.module.css'
import { Aviso, MensagemErro } from '../../ui/Mensagem'

const paraCampo = (pontosBase: number | null) => (pontosBase === null ? '' : formatarPontosBase(pontosBase, false))

// Campo vazio = não configurado (null); senão, percentual em pontos-base.
function lerOpcional(texto: string): number | null {
  return texto.trim() === '' ? null : parsePercentual(texto)
}

function Formulario({ financas, onSalvar }: { financas: Financas; onSalvar: (novas: Financas) => Promise<unknown> }) {
  const [campos, setCampos] = useState({
    cdi: paraCampo(financas.cdiAnual),
    percentual: paraCampo(financas.percentualDoCdi),
    limite: paraCampo(financas.limiteParcelas),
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
    let lidas: Financas
    try {
      lidas = {
        cdiAnual: lerOpcional(campos.cdi),
        percentualDoCdi: parsePercentual(campos.percentual),
        limiteParcelas: lerOpcional(campos.limite),
      }
    } catch {
      setErro('Use percentuais como 14,9 (até 2 casas, com vírgula).')
      return
    }
    // As mesmas faixas que o main confere, com a mensagem em português.
    const validadas = financasSchema.safeParse(lidas)
    if (!validadas.success) {
      setErro('O CDI vai de 0 a 100%, o rendimento de 0 a 300% do CDI e o limite de 0,01% a 100%.')
      return
    }
    const novas = validadas.data
    try {
      await onSalvar(novas)
      setErro(undefined)
      setSalvo(true)
    } catch (falha) {
      setErro(mensagemDeErro(falha))
    }
  }

  return (
    <form className={layout.formulario} onSubmit={salvar}>
      <span className={layout.nota}>
        Usados no “Posso comprar?” da Wishlist: o CDI traz as parcelas a valor presente para comparar com o preço à vista, e o
        limite avisa quando as parcelas passam dessa fatia do salário líquido (também no Dashboard).
      </span>
      <div className={layout.linha}>
        <Input
          rotulo="CDI (% ao ano)"
          inputMode="decimal"
          placeholder="Ex.: 14,9"
          value={campos.cdi}
          onChange={(evento) => alterarCampo('cdi', evento.target.value)}
        />
        <Input
          rotulo="Rende (% do CDI)"
          inputMode="decimal"
          value={campos.percentual}
          onChange={(evento) => alterarCampo('percentual', evento.target.value)}
          required
        />
      </div>
      <Input
        rotulo="Limite de parcelas (% do líquido)"
        inputMode="decimal"
        placeholder="Vazio = sem alerta"
        value={campos.limite}
        onChange={(evento) => alterarCampo('limite', evento.target.value)}
      />
      <span className={layout.nota}>Deixe o CDI vazio para não comparar, e o limite vazio para não alertar.</span>
      <MensagemErro texto={erro} />
      {salvo && <Aviso>Salvo.</Aviso>}
      <div className={layout.acoes}>
        <Button type="submit">Salvar</Button>
      </div>
    </form>
  )
}

// CDI, % do CDI e limite de comprometimento (T-24).
export function CartaoFinancas() {
  const carregar = useCallback(() => chamar('config:obterFinancas', {}), [])
  const { dados, erro, alterar } = useCarregar(carregar)
  return (
    <Card titulo="Simulação de compras" tom="menta" icone={Landmark}>
      <MensagemErro texto={erro} />
      {dados && <Formulario financas={dados} onSalvar={(novas) => alterar(chamar('config:definirFinancas', novas))} />}
    </Card>
  )
}
