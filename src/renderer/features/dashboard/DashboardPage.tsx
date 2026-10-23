import { PiggyBank, Receipt, TrendingDown, Wallet } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { ehCompetencia, formatarCompetencia } from '../../../core/competencia'
import { formatarPercentual } from '../../../core/money'
import { formatarPontosBase } from '../../../core/percentual'
import { BARRAS_DA_PROJECAO, type AlertaLimite, type Dashboard, type ResumoMes } from '../../../shared/schemas/dashboard'
import { Button } from '../../ui/Button'
import { Card } from '../../ui/Card'
import { Input } from '../../ui/Input'
import layout from '../../ui/layout.module.css'
import { LimiteDeErro } from '../../ui/LimiteDeErro'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import { Money } from '../../ui/Money'
import { Pagina } from '../../ui/Pagina'
import { AvisosDaWishlist } from './AvisosDaWishlist'
import { CartaoEditavel } from './CartaoEditavel'
import { eRamo, grupoDoNo, TOKEN_DA_BARRA, tokenDoNo } from './cores'
import estilos from './DashboardPage.module.css'
import { PainelDeCores } from './PainelDeCores'
import { ProjecaoChart } from './ProjecaoChart'
import { useDashboard } from './useDashboard'
import { usePersonalizacao, type Personalizacao } from './usePersonalizacao'

// recharts é pesado: só o Sankey sai do chunk inicial (o Dashboard abre o app).
const FluxoSankey = lazy(() => import('./FluxoSankey'))

function TextoDoAviso({ resumo }: { resumo: ResumoMes }) {
  const mesTrabalhado = formatarCompetencia(resumo.competenciaDoSalario)
  if (resumo.aviso?.tipo === 'sem-renda')
    return <>Nenhum salário vigente em {mesTrabalhado}. Cadastre sua renda na tela Renda.</>
  if (resumo.aviso?.tipo === 'sem-tabela')
    return <>Não há tabela de {resumo.aviso.imposto} para o salário de {mesTrabalhado}; o líquido não pôde ser calculado.</>
  return null
}

// Limite de comprometimento (T-24): parcelas do mês ÷ líquido, configurado em Configurações.
function TextoDoLimite({ alerta, competencia }: { alerta: AlertaLimite; competencia: string }) {
  const limite = formatarPontosBase(alerta.limite)
  const mes = formatarCompetencia(competencia)
  if (alerta.percentual === null) return <>Há parcelas em {mes} sem salário líquido para cobri-las (limite: {limite} do líquido).</>
  return (
    <>
      As parcelas de {mes} somam {formatarPontosBase(alerta.percentual)} do líquido, acima do limite de {limite}.
    </>
  )
}

// Sem tabela de imposto o líquido é desconhecido (não zero): Líquido e Sobra ficam "—".
function ValorOuTraco({ centavos, conhecido }: { centavos: number; conhecido: boolean }) {
  return <p className={layout.total}>{conhecido ? <Money centavos={centavos} /> : '—'}</p>
}

function Cards({ resumo }: { resumo: ResumoMes }) {
  const liquidoConhecido = resumo.aviso?.tipo !== 'sem-tabela'
  const percentualComprometido = liquidoConhecido ? formatarPercentual(resumo.comprometido, resumo.liquido) : null
  const deficit = liquidoConhecido && resumo.sobra < 0
  return (
    <div className={estilos.cards}>
      <Card titulo="Líquido" tom="ciano" icone={Wallet}>
        <ValorOuTraco centavos={resumo.liquido} conhecido={liquidoConhecido} />
        <span className={layout.nota}>salário de {formatarCompetencia(resumo.competenciaDoSalario)}</span>
      </Card>
      <Card titulo="Comprometido" tom="ambar" icone={Receipt}>
        <p className={layout.total}>
          <Money centavos={resumo.comprometido} />
        </p>
        <span className={layout.nota}>
          fixos <Money centavos={resumo.gastosFixos} /> · parcelas <Money centavos={resumo.parcelas} />
          {percentualComprometido && ` · ${percentualComprometido} do líquido`}
        </span>
      </Card>
      <Card titulo={deficit ? 'Déficit' : 'Sobra'} tom={deficit ? 'coral' : 'menta'} icone={deficit ? TrendingDown : PiggyBank}>
        <ValorOuTraco centavos={resumo.sobra} conhecido={liquidoConhecido} />
        <span className={layout.nota}>
          {!liquidoConhecido ? 'depende do líquido' : deficit ? 'o comprometido passa do líquido' : 'livre no mês'}
        </span>
      </Card>
    </div>
  )
}

const ROTULO_DA_BARRA = { positiva: 'Sobra', negativa: 'Déficit' } as const

// Sankey com engrenagem (T-26): cor de cada nó do mês (nós novos, como o Déficit, entram
// na lista quando aparecem) e nós arrastáveis.
function GraficoDoFluxo({ dados, personalizacao }: { dados: Dashboard; personalizacao: Personalizacao }) {
  const { personalizacao: atual, visualizar, salvar, erro } = personalizacao
  const comCor = (id: string, cor: string) => ({ ...atual, coresSankey: { ...atual.coresSankey, [id]: cor } })
  const titulo = `Para onde vai o dinheiro em ${formatarCompetencia(dados.resumo.competencia)}`
  const rotuloDoNo = (id: string) => dados.fluxo.nos.find((no) => no.id === id)?.rotulo ?? id
  if (dados.fluxo.ligacoes.length === 0)
    return (
      <Card titulo={titulo}>
        <Aviso>Nada para mostrar neste mês.</Aviso>
      </Card>
    )
  return (
    <CartaoEditavel
      titulo={titulo}
      painel={(fechar) => (
        <PainelDeCores
          campos={dados.fluxo.nos.map(({ id, rotulo }) => ({
            chave: id,
            rotulo,
            cor: atual.coresSankey[id],
            token: tokenDoNo(id),
            // Ramo sem cor própria segue a do grupo (Gastos fixos ou Parcelas).
            grupo: eRamo(id) ? { rotulo: rotuloDoNo(grupoDoNo(id)), cor: atual.coresSankey[grupoDoNo(id)] } : undefined,
          }))}
          erro={erro}
          onVisualizar={(id, cor) => visualizar(comCor(id, cor))}
          onConfirmar={(id, cor) => void salvar(comCor(id, cor))}
          temCores={Object.keys(atual.coresSankey).length > 0}
          onRestaurarCores={() => void salvar({ ...atual, coresSankey: {} })}
          extras={
            Object.keys(atual.posicoesSankey).length > 0 && (
              <Button variante="discreto" onClick={() => void salvar({ ...atual, posicoesSankey: {} })}>
                Restaurar layout
              </Button>
            )
          }
          onFechar={() => {
            visualizar(undefined)
            fechar()
          }}
        />
      )}
    >
      <LimiteDeErro mensagem="Não foi possível carregar o gráfico.">
        <Suspense fallback={<div className={estilos.grafico} />}>
          <FluxoSankey
            fluxo={dados.fluxo}
            liquido={dados.resumo.liquido}
            cores={atual.coresSankey}
            posicoes={atual.posicoesSankey}
            onMover={(id, deslocamento) =>
              void salvar({ ...atual, posicoesSankey: { ...atual.posicoesSankey, [id]: deslocamento } })
            }
          />
        </Suspense>
      </LimiteDeErro>
      <span className={layout.nota}>Arraste os blocos para reorganizar o gráfico.</span>
    </CartaoEditavel>
  )
}

// Projeção com engrenagem (T-26): cor das barras de sobra e de déficit.
function GraficoDaProjecao({ meses, personalizacao }: { meses: ResumoMes[]; personalizacao: Personalizacao }) {
  const { personalizacao: atual, visualizar, salvar, erro } = personalizacao
  const comCor = (barra: string, cor: string) => ({ ...atual, coresProjecao: { ...atual.coresProjecao, [barra]: cor } })
  return (
    <CartaoEditavel
      titulo="Sobra projetada (12 meses)"
      painel={(fechar) => (
        <PainelDeCores
          campos={BARRAS_DA_PROJECAO.map((barra) => ({
            chave: barra,
            rotulo: ROTULO_DA_BARRA[barra],
            cor: atual.coresProjecao[barra],
            token: TOKEN_DA_BARRA[barra],
          }))}
          erro={erro}
          onVisualizar={(barra, cor) => visualizar(comCor(barra, cor))}
          onConfirmar={(barra, cor) => void salvar(comCor(barra, cor))}
          temCores={Object.keys(atual.coresProjecao).length > 0}
          onRestaurarCores={() => void salvar({ ...atual, coresProjecao: {} })}
          onFechar={() => {
            visualizar(undefined)
            fechar()
          }}
        />
      )}
    >
      <ProjecaoChart meses={meses} cores={atual.coresProjecao} />
    </CartaoEditavel>
  )
}

export default function DashboardPage() {
  const dashboard = useDashboard()
  const { dados } = dashboard
  const personalizacao = usePersonalizacao()

  return (
    <Pagina titulo="Dashboard">
      <MensagemErro texto={dashboard.erro} />
      <div className={estilos.seletorMes}>
        <Input
          rotulo="Mês"
          type="month"
          value={dashboard.competencia}
          onChange={(evento) => ehCompetencia(evento.target.value) && dashboard.setCompetencia(evento.target.value)}
        />
      </div>
      {dados && (
        <>
          <Cards resumo={dados.resumo} />
          {dados.resumo.aviso && (
            <div className={estilos.bloco}>
              <Card>
                <Aviso>
                  <TextoDoAviso resumo={dados.resumo} />
                </Aviso>
              </Card>
            </div>
          )}
          {dados.alertaLimite && (
            <div className={estilos.bloco}>
              <Card titulo="Limite de comprometimento" tom="coral">
                <Aviso>
                  <TextoDoLimite alerta={dados.alertaLimite} competencia={dados.resumo.competencia} />
                </Aviso>
              </Card>
            </div>
          )}
          <AvisosDaWishlist />
          <div className={estilos.bloco}>
            <GraficoDoFluxo dados={dados} personalizacao={personalizacao} />
          </div>
          <div className={estilos.bloco}>
            <GraficoDaProjecao meses={dados.projecao} personalizacao={personalizacao} />
          </div>
        </>
      )}
    </Pagina>
  )
}
