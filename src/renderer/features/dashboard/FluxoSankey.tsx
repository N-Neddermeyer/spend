import { useEffect, useRef, useState, type PointerEvent as EventoPonteiro } from 'react'
import { ResponsiveContainer, Sankey } from 'recharts'
import type { SankeyLinkProps as LinkProps, SankeyNodeProps as NodeProps } from 'recharts'
import {
  limitarAoGrafico,
  paraFracao,
  paraPixels,
  SEM_DESLOCAMENTO,
  type Area,
  type Pixels,
  type Retangulo,
} from '../../../core/dashboard/posicao-sankey'
import { formatarPercentual, formatarReais } from '../../../core/money'
import type { Deslocamento, Fluxo, IdNoFluxo, PersonalizacaoDashboard } from '../../../shared/schemas/dashboard'
import { corDoNo, eRamo, grupoDoNo } from './cores'
import estilos from './DashboardPage.module.css'

interface FluxoSankeyProps {
  fluxo: Fluxo
  liquido: number
  cores: PersonalizacaoDashboard['coresSankey']
  posicoes: PersonalizacaoDashboard['posicoesSankey']
  // Fim do arraste de um nó (T-26): a nova posição, em fração da área do gráfico.
  onMover: (id: IdNoFluxo, deslocamento: Deslocamento) => void
}

// Geometria do gráfico (unidades do SVG do recharts, não CSS).
const LARGURA_NO = 12
const ESPACO_ENTRE_NOS = 24
const AFASTAMENTO_ROTULO = 8
const MARGEM = { top: 16, right: 150, bottom: 16, left: 8 }
// Altura por ramo (Gastos fixos e Parcelas abertos item a item): rótulo de 2 linhas mais o nodePadding.
const ALTURA_POR_RAMO = 48
// Nome de gasto ou parcelado vai até 80 caracteres; o completo fica na dica.
const ROTULO_MAXIMO = 20

// Por caractere (Array.from), para não partir emoji ao meio.
function encurtar(texto: string): string {
  const letras = Array.from(texto)
  return letras.length > ROTULO_MAXIMO ? `${letras.slice(0, ROTULO_MAXIMO - 1).join('').trimEnd()}…` : texto
}

interface NoComId {
  id: IdNoFluxo
  name: string
  value: number
  // Layout do recharts: posição e tamanho (dx = largura, dy = altura).
  x: number
  y: number
  dx: number
  dy: number
}

const retangulo = ({ x, y, dx, dy }: NoComId): Retangulo => ({ x, y, largura: dx, altura: dy })

interface Arraste {
  id: IdNoFluxo
  // Posição do nó no layout automático, para limitar o arraste à área do gráfico.
  no: Retangulo
  inicio: { x: number; y: number }
  base: Pixels
  atual: Pixels
}

// Só o que sai do Líquido (e os ramos dele) é medido em "% do líquido"; o resto mostra só o valor.
const DESTINOS_DO_LIQUIDO = new Set<IdNoFluxo>(['gastosFixos', 'parcelas', 'sobra'])

function descricao(no: NoComId, valor: number, liquido: number): string {
  const percentual = DESTINOS_DO_LIQUIDO.has(grupoDoNo(no.id)) ? formatarPercentual(valor, liquido) : null
  return `${no.name}: ${formatarReais(valor)}${percentual ? ` (${percentual} do líquido)` : ''}`
}

// Área de desenho (sem as margens, onde ficam os rótulos à direita).
function areaDeDesenho({ largura, altura }: Area): Retangulo {
  return {
    x: MARGEM.left,
    y: MARGEM.top,
    largura: Math.max(1, largura - MARGEM.left - MARGEM.right),
    altura: Math.max(1, altura - MARGEM.top - MARGEM.bottom),
  }
}

export default function FluxoSankey({ fluxo, liquido, cores, posicoes, onMover }: FluxoSankeyProps) {
  const caixa = useRef<HTMLDivElement>(null)
  const [tamanho, setTamanho] = useState<Area>()
  const [arraste, setArraste] = useState<Arraste>()

  // O deslocamento é fração da área: precisa do tamanho real do gráfico.
  useEffect(() => {
    const elemento = caixa.current
    if (!elemento) return
    const observador = new ResizeObserver(([entrada]) => {
      if (entrada) setTamanho({ largura: entrada.contentRect.width, altura: entrada.contentRect.height })
    })
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [])

  const area = tamanho && areaDeDesenho(tamanho)

  // A posição salva também é limitada ao desenhar: a altura do nó muda de mês para mês.
  function deslocamento(id: IdNoFluxo, no: Retangulo): Pixels {
    if (arraste?.id === id) return arraste.atual
    return area ? limitarAoGrafico(no, paraPixels(posicoes[id], area), area) : SEM_DESLOCAMENTO
  }

  // Durante o arraste o ponteiro pode sair do nó: ouve a janela até soltar.
  useEffect(() => {
    if (!arraste || !area) return
    const mover = (evento: PointerEvent) => {
      const bruto = { dx: arraste.base.dx + evento.clientX - arraste.inicio.x, dy: arraste.base.dy + evento.clientY - arraste.inicio.y }
      setArraste({ ...arraste, atual: limitarAoGrafico(arraste.no, bruto, area) })
    }
    // Só grava se a posição salva mudar (clique sem arrastar, ou nó já na borda, não grava).
    const soltar = () => {
      setArraste(undefined)
      const nova = paraFracao(arraste.atual, area)
      const anterior = paraFracao(arraste.base, area)
      if (nova.dx !== anterior.dx || nova.dy !== anterior.dy) onMover(arraste.id, nova)
    }
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar, { once: true })
    return () => {
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
    }
  }, [arraste, area, onMover])

  const indice = new Map(fluxo.nos.map(({ id }, posicao) => [id, posicao]))
  const ramos = fluxo.nos.filter(({ id }) => eRamo(id)).length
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
    const retanguloDoNo = { x, y, largura: width, altura: height }
    const { dx, dy } = deslocamento(no.id, retanguloDoNo)
    const xRotulo = x + dx + width + AFASTAMENTO_ROTULO
    const iniciar = (evento: EventoPonteiro<SVGGElement>) => {
      if (evento.button !== 0) return
      evento.preventDefault()
      const base = deslocamento(no.id, retanguloDoNo)
      setArraste({ id: no.id, no: retanguloDoNo, inicio: { x: evento.clientX, y: evento.clientY }, base, atual: base })
    }
    return (
      <g className={estilos.noFluxo} data-arrastando={arraste?.id === no.id || undefined} onPointerDown={iniciar}>
        <title>{`${descricao(no, valor, liquido)} — arraste para mover`}</title>
        <rect x={x + dx} y={y + dy} width={width} height={height} style={{ fill: corDoNo(no.id, cores) }} />
        <text x={xRotulo} y={y + dy + height / 2} className={estilos.rotuloFluxo}>
          <tspan x={xRotulo} dy="-0.2em">
            {encurtar(no.name)}
          </tspan>
          <tspan x={xRotulo} dy="1.2em" className={estilos.valorFluxo}>
            {formatarReais(valor)}
          </tspan>
        </text>
      </g>
    )
  }

  // As pontas da ligação acompanham os nós deslocados.
  function Ligacao({ sourceX, sourceY, sourceControlX, targetX, targetY, targetControlX, linkWidth, payload }: LinkProps) {
    const destino = payload.target as unknown as NoComId
    const origem = payload.source as unknown as NoComId
    const de = deslocamento(origem.id, retangulo(origem))
    const para = deslocamento(destino.id, retangulo(destino))
    const [x0, y0, x1, y1] = [sourceX + de.dx, sourceY + de.dy, targetX + para.dx, targetY + para.dy]
    const [c0, c1] = [sourceControlX + de.dx, targetControlX + para.dx]
    return (
      <path
        d={`M${x0},${y0} C${c0},${y0} ${c1},${y1} ${x1},${y1}`}
        className={estilos.ligacaoFluxo}
        style={{ stroke: corDoNo(destino.id, cores), strokeWidth: Math.max(1, linkWidth) }}
      >
        <title>{`${origem.name} → ${descricao(destino, payload.value, liquido)}`}</title>
      </path>
    )
  }

  return (
    <div
      ref={caixa}
      className={estilos.grafico}
      style={{ height: `max(var(--altura-grafico), ${ramos * ALTURA_POR_RAMO + MARGEM.top + MARGEM.bottom}px)` }}
      role="img"
      aria-label="Fluxo do dinheiro no mês"
    >
      <ResponsiveContainer width="100%" height="100%">
        <Sankey
          data={dados}
          node={No}
          link={Ligacao}
          nodeWidth={LARGURA_NO}
          nodePadding={ESPACO_ENTRE_NOS}
          margin={MARGEM}
          sort={false}
          // "left": Impostos e Sobra ficam na sua coluna, não na última (a dos ramos).
          align="left"
        />
      </ResponsiveContainer>
    </div>
  )
}
