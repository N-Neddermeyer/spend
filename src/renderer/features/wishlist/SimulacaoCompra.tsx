import { useEffect, useState } from 'react'
import { formatarCompetencia, formatarCompetenciaCurta } from '../../../core/competencia'
import { parseReais } from '../../../core/money'
import { formatarPontosBase } from '../../../core/percentual'
import type { ResumoMes } from '../../../shared/schemas/dashboard'
import type { CondicoesDaCompra, Simulacao } from '../../../shared/schemas/simulacao'
import type { ItemComCotacao } from '../../../shared/schemas/wishlist'
import { chamar, mensagemDeErro } from '../../app/api'
import { competenciaDeHoje } from '../../app/datas'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Input } from '../../ui/Input'
import layout from '../../ui/layout.module.css'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import { Money } from '../../ui/Money'
import { CamposDaCompra, useCamposDaCompra } from './CamposDaCompra'
import estilos from './WishlistPage.module.css'

type Resposta = { chave: string } & ({ simulacao: Simulacao } | { erro: string })

// Refaz a simulação a cada mudança válida dos campos. Uma resposta que chega depois de as
// condições mudarem é ignorada; a chave impede mostrar a de condições já apagadas.
function useSimulacao(condicoes: CondicoesDaCompra | null, precoAVista: number | null) {
  const [resposta, setResposta] = useState<Resposta>()
  const chave = condicoes && `${condicoes.valorTotal}|${condicoes.numParcelas}|${condicoes.dataPrimeiraParcela}|${precoAVista}`

  useEffect(() => {
    if (!condicoes || !chave) return
    let valida = true
    chamar('dashboard:simular', { competencia: competenciaDeHoje(), compra: condicoes, precoAVista })
      .then((simulacao) => valida && setResposta({ chave, simulacao }))
      .catch((falha: unknown) => valida && setResposta({ chave, erro: mensagemDeErro(falha) }))
    return () => {
      valida = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `chave` resume condições e preço, e o objeto muda a cada render.
  }, [chave])

  const atual = resposta?.chave === chave ? resposta : undefined
  return {
    simulando: chave !== null && !atual,
    simulacao: atual && 'simulacao' in atual ? atual.simulacao : undefined,
    erro: atual && 'erro' in atual ? atual.erro : undefined,
  }
}

function veredito({ primeiroNegativoAntes: antes, primeiroNegativoDepois: depois, mesesSemTabela }: Simulacao): string {
  const [primeiroSemTabela] = mesesSemTabela
  if (!depois && primeiroSemTabela)
    return mesesSemTabela.length === 1
      ? `Falta a tabela de imposto de ${formatarCompetencia(primeiroSemTabela)}: sem ela não dá para dizer se cabe.`
      : `Faltam tabelas de imposto em ${mesesSemTabela.length} meses: sem elas não dá para dizer se cabe.`
  if (!depois) return 'Cabe: a sobra continua positiva nos próximos 12 meses.'
  if (!antes) return `Não cabe: a sobra ficaria negativa em ${formatarCompetencia(depois)}.`
  if (depois < antes)
    return `A sobra já fica negativa em ${formatarCompetencia(antes)}; com a compra, já em ${formatarCompetencia(depois)}.`
  return `A sobra já fica negativa em ${formatarCompetencia(antes)}, com ou sem a compra.`
}

const NOMES = { avista: 'À vista', parcelado: 'Parcelado' } as const

// À vista × parcelado (T-24): o preço à vista contra o valor presente das parcelas.
function TextoDaComparacao({ comparacao }: { comparacao: NonNullable<Simulacao['comparacao']> }) {
  if (comparacao.tipo === 'sem-cdi') return <>Cadastre o CDI em Configurações para comparar à vista × parcelado.</>
  const { rendimento, valorPresente, precoAVista, maisBarato, diferenca } = comparacao
  const taxa = `${formatarPontosBase(rendimento.percentualDoCdi)} do CDI de ${formatarPontosBase(rendimento.cdiAnual)} a.a.`
  return (
    <>
      {maisBarato === 'empate' ? 'À vista e parcelado empatam' : <>{NOMES[maisBarato]} sai mais barato em <Money centavos={diferenca} /></>}
      : as parcelas valem <Money centavos={valorPresente} /> no mês da 1ª parcela (rendendo {taxa}) contra <Money centavos={precoAVista} /> à vista.
    </>
  )
}

// Como no veredito: separa o que já passava do limite sem a compra.
function TextoDoLimite({ simulacao }: { simulacao: Simulacao }) {
  const { limiteParcelas, primeiroAcimaDoLimiteAntes: antes, primeiroAcimaDoLimiteDepois: depois } = simulacao
  if (limiteParcelas === null || !depois) return null
  const limite = `${formatarPontosBase(limiteParcelas)} do líquido`
  if (!antes) return <>Com a compra, as parcelas passam do limite de {limite} em {formatarCompetencia(depois)}.</>
  if (depois < antes)
    return (
      <>
        As parcelas já passam do limite de {limite} em {formatarCompetencia(antes)}; com a compra, já em {formatarCompetencia(depois)}.
      </>
    )
  return <>As parcelas já passam do limite de {limite} em {formatarCompetencia(antes)}, com ou sem a compra.</>
}

function lerPreco(texto: string): number | null | 'invalido' {
  if (texto.trim() === '') return null
  try {
    const centavos = parseReais(texto)
    return centavos > 0 ? centavos : 'invalido'
  } catch {
    return 'invalido'
  }
}

function Sobra({ mes }: { mes: ResumoMes | undefined }) {
  if (!mes) return null
  // Sem tabela de imposto o líquido é desconhecido (D31).
  if (mes.aviso?.tipo === 'sem-tabela') return <>—</>
  return <Money centavos={mes.sobra} className={mes.sobra < 0 ? estilos.negativo : undefined} />
}

interface SimulacaoCompraProps {
  item: ItemComCotacao
  onFechar: () => void
}

// "Posso comprar?" (T-23): a projeção de 12 meses sem e com a compra, sem gravar nada,
// com o limite de comprometimento e à vista × parcelado (T-24).
// Use `key` para reiniciar ao trocar de item.
export function SimulacaoCompra({ item: { item, ultimaCotacao }, onFechar }: SimulacaoCompraProps) {
  const campos = useCamposDaCompra(ultimaCotacao)
  // Preço à vista só conta no parcelado; vazio = o total (parcelado sem juros).
  const [precoAVista, setPrecoAVista] = useState('')
  const preco = campos.parcelado ? lerPreco(precoAVista) : null
  const { simulando, simulacao, erro } = useSimulacao(preco === 'invalido' ? null : campos.condicoes, preco === 'invalido' ? null : preco)
  const semRenda = simulacao?.antes.some((mes) => mes.aviso?.tipo === 'sem-renda')

  return (
    <Card titulo={`Posso comprar “${item.item}”?`} tom="ceu">
      <form className={layout.formulario} onSubmit={(evento) => evento.preventDefault()}>
        <CamposDaCompra campos={campos} />
        {campos.parcelado && (
          <Input
            rotulo="Preço à vista (R$)"
            inputMode="decimal"
            placeholder="Vazio = mesmo total"
            value={precoAVista}
            onChange={(evento) => setPrecoAVista(evento.target.value)}
            erro={preco === 'invalido' ? 'Informe um valor como 3.000,00' : undefined}
          />
        )}
        {!campos.condicoes && <p className={layout.nota}>Informe o valor{campos.parcelado && ' e as parcelas'} para simular.</p>}
        {simulando && <p className={layout.nota}>Simulando…</p>}
        <MensagemErro texto={erro} />
        {simulacao && (
          <>
            <Aviso>{veredito(simulacao)}</Aviso>
            {simulacao.primeiroAcimaDoLimiteDepois && (
              <Aviso>
                <TextoDoLimite simulacao={simulacao} />
              </Aviso>
            )}
            {simulacao.comparacao && (
              <Aviso>
                <TextoDaComparacao comparacao={simulacao.comparacao} />
              </Aviso>
            )}
            {semRenda && <p className={layout.nota}>Há meses sem renda cadastrada: a sobra deles é só o que sai.</p>}
            <table className={estilos.simulacao}>
              <caption className={layout.oculto}>Sobra projetada sem e com a compra</caption>
              <thead>
                <tr>
                  <th scope="col">Mês</th>
                  <th scope="col">Sem a compra</th>
                  <th scope="col">Com a compra</th>
                </tr>
              </thead>
              <tbody>
                {simulacao.antes.map((mes, indice) => (
                  <tr key={mes.competencia} data-destaque={mes.competencia === simulacao.primeiroNegativoDepois || undefined}>
                    <th scope="row">{formatarCompetenciaCurta(mes.competencia)}</th>
                    <td>
                      <Sobra mes={mes} />
                    </td>
                    <td>
                      <Sobra mes={simulacao.depois[indice]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        <p className={layout.nota}>Só uma simulação: nada é gravado.</p>
        <div className={layout.acoes}>
          <Button variante="discreto" onClick={onFechar}>
            Fechar
          </Button>
        </div>
      </form>
    </Card>
  )
}
