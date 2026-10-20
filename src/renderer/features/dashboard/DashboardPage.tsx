import { PiggyBank, Receipt, TrendingDown, Wallet } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { ehCompetencia, formatarCompetencia } from '../../../core/competencia'
import { formatarPercentual } from '../../../core/money'
import { formatarPontosBase } from '../../../core/percentual'
import type { AlertaLimite, ResumoMes } from '../../../shared/schemas/dashboard'
import { Card } from '../../ui/Card'
import { Input } from '../../ui/Input'
import layout from '../../ui/layout.module.css'
import { LimiteDeErro } from '../../ui/LimiteDeErro'
import { Aviso, MensagemErro } from '../../ui/Mensagem'
import { Money } from '../../ui/Money'
import { Pagina } from '../../ui/Pagina'
import { AvisosDaWishlist } from './AvisosDaWishlist'
import estilos from './DashboardPage.module.css'
import { ProjecaoChart } from './ProjecaoChart'
import { useDashboard } from './useDashboard'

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

export default function DashboardPage() {
  const dashboard = useDashboard()
  const { dados } = dashboard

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
            <Card titulo={`Para onde vai o dinheiro em ${formatarCompetencia(dados.resumo.competencia)}`}>
              {dados.fluxo.ligacoes.length === 0 ? (
                <Aviso>Nada para mostrar neste mês.</Aviso>
              ) : (
                <LimiteDeErro mensagem="Não foi possível carregar o gráfico.">
                  <Suspense fallback={<div className={estilos.grafico} />}>
                    <FluxoSankey fluxo={dados.fluxo} liquido={dados.resumo.liquido} />
                  </Suspense>
                </LimiteDeErro>
              )}
            </Card>
          </div>
          <div className={estilos.bloco}>
            <Card titulo="Sobra projetada (12 meses)">
              <ProjecaoChart meses={dados.projecao} />
            </Card>
          </div>
        </>
      )}
    </Pagina>
  )
}
