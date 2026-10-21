import type { Deslocamento } from '../../shared/schemas/dashboard'

// Arrastar os nós do Sankey (T-26, D45). O deslocamento é guardado em fração da área do
// gráfico, para valer em qualquer tamanho de janela; na tela vira pixels.

export interface Area {
  largura: number
  altura: number
}

export interface Retangulo {
  x: number
  y: number
  largura: number
  altura: number
}

export interface Pixels {
  dx: number
  dy: number
}

export const SEM_DESLOCAMENTO: Pixels = { dx: 0, dy: 0 }

function validarArea({ largura, altura }: Area): void {
  if (!(largura > 0) || !(altura > 0)) throw new Error(`Área inválida: ${largura}×${altura}`)
}

export function paraPixels(deslocamento: Deslocamento | undefined, area: Area): Pixels {
  validarArea(area)
  if (!deslocamento) return SEM_DESLOCAMENTO
  return { dx: deslocamento.dx * area.largura, dy: deslocamento.dy * area.altura }
}

// Quatro casas bastam (0,01% da área) e mantêm o JSON da config curto.
const arredondar = (fracao: number) => Math.round(Math.min(1, Math.max(-1, fracao)) * 10_000) / 10_000

export function paraFracao(pixels: Pixels, area: Area): Deslocamento {
  validarArea(area)
  return { dx: arredondar(pixels.dx / area.largura), dy: arredondar(pixels.dy / area.altura) }
}

// O nó (na posição do layout automático) deslocado não sai da área de desenho.
export function limitarAoGrafico(no: Retangulo, pixels: Pixels, limites: Retangulo): Pixels {
  const ajustar = (inicio: number, tamanho: number, desloc: number, minimo: number, espaco: number) => {
    const maximo = Math.max(minimo, minimo + espaco - tamanho)
    return Math.min(maximo, Math.max(minimo, inicio + desloc)) - inicio
  }
  return {
    dx: ajustar(no.x, no.largura, pixels.dx, limites.x, limites.largura),
    dy: ajustar(no.y, no.altura, pixels.dy, limites.y, limites.altura),
  }
}
