import { ResponsiveContainer, Sankey } from 'recharts'
import type { SankeyLinkProps as LinkProps, SankeyNodeProps as NodeProps } from 'recharts'
import { formatarPercentual, formatarReais } from '../../../core/money'
import type { Fluxo, IdNoFluxo } from '../../../shared/schemas/dashboard'
import { COR_DO_NO } from './cores'
import estilos from './DashboardPage.module.css'

interface FluxoSankeyProps {
  fluxo: Fluxo
  liquido: number
}

// Geometria do gráfico (unidades do SVG do recharts, não CSS).
const LARGURA_NO = 12
const ESPACO_ENTRE_NOS = 24
const AFASTAMENTO_ROTULO = 8
const MARGEM = { top: 16, right: 120, bottom: 16, left: 8 }

interface NoComId {
  id: IdNoFluxo
  name: string
  value: number
}

// Só o que sai do Líquido é medido em "% do líquido"; o resto mostra só o valor.
const DESTINOS_DO_LIQUIDO = new Set<IdNoFluxo>(['gastosFixos', 'parcelas', 'sobra'])

function descricao(no: NoComId, valor: number, liquido: number): string {
  const percentual = DESTINOS_DO_LIQUIDO.has(no.id) ? formatarPercentual(valor, liquido) : null
  return `${no.name}: ${formatarReais(valor)}${percentual ? ` (${percentual} do líquido)` : ''}`
}

export default function FluxoSankey({ fluxo, liquido }: FluxoSankeyProps) {
  const indice = new Map(fluxo.nos.map(({ id }, posicao) => [id, posicao]))
  const dados = {
    nodes: fluxo.nos.map(({ id, rotulo }) => ({ id, name: rotulo })),
    links: fluxo.ligacoes.map(({ de, para, valor }) => ({
      source: indice.get(de) ?? 0,
      target: indice.get(para) ?? 0,
      value: valor,
    })),
  }

  function No({ x, y, width, height, payload }: NodeProps) {
    const no = payload as unknown as NoComId
    // O valor do nó Líquido no Sankey soma o déficit que entra nele; o rótulo mostra o líquido real.
    const valor = no.id === 'liquido' ? liquido : no.value
    const xRotulo = x + width + AFASTAMENTO_ROTULO
    return (
      <g>
        <title>{descricao(no, valor, liquido)}</title>
        <rect x={x} y={y} width={width} height={height} style={{ fill: COR_DO_NO[no.id] }} />
        <text x={xRotulo} y={y + height / 2} className={estilos.rotuloFluxo}>
          <tspan x={xRotulo} dy="-0.2em">
            {no.name}
          </tspan>
          <tspan x={xRotulo} dy="1.2em" className={estilos.valorFluxo}>
            {formatarReais(valor)}
          </tspan>
        </text>
      </g>
    )
  }

  function Ligacao({ sourceX, sourceY, sourceControlX, targetX, targetY, targetControlX, linkWidth, payload }: LinkProps) {
    const destino = payload.target as unknown as NoComId
    const origem = payload.source as unknown as NoComId
    return (
      <path
        d={`M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
        className={estilos.ligacaoFluxo}
        style={{ stroke: COR_DO_NO[destino.id], strokeWidth: Math.max(1, linkWidth) }}
      >
        <title>{`${origem.name} → ${descricao(destino, payload.value, liquido)}`}</title>
      </path>
    )
  }

  return (
    <div className={estilos.grafico} role="img" aria-label="Fluxo do dinheiro no mês">
      <ResponsiveContainer width="100%" height="100%">
        <Sankey
          data={dados}
          node={No}
          link={Ligacao}
          nodeWidth={LARGURA_NO}
          nodePadding={ESPACO_ENTRE_NOS}
          margin={MARGEM}
          sort={false}
        />
      </ResponsiveContainer>
    </div>
  )
}
