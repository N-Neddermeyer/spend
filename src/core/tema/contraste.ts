// Contraste WCAG 2.x (T-26): confere os temas e avisa quando uma cor escolhida no Dashboard
// fica apagada sobre o card.

// Texto (AA) e elemento gráfico (WCAG 1.4.11: barras, nós e ligações).
export const CONTRASTE_TEXTO = 4.5
export const CONTRASTE_GRAFICO = 3

function canais(cor: string): [number, number, number] {
  const achado = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(cor.trim())
  if (!achado) throw new Error(`Cor inválida: ${cor}`)
  return [Number.parseInt(achado[1] ?? '', 16), Number.parseInt(achado[2] ?? '', 16), Number.parseInt(achado[3] ?? '', 16)]
}

// Luminância relativa, de 0 (preto) a 1 (branco).
export function luminancia(cor: string): number {
  const [r, g, b] = canais(cor).map((canal) => {
    const c = canal / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// Razão de contraste, de 1 a 21; a ordem das cores não importa.
export function contraste(a: string, b: string): number {
  const [clara, escura] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number]
  return (clara + 0.05) / (escura + 0.05)
}

// Uma casa, para baixo: 2,99:1 nunca aparece como 3,0:1.
export function formatarRazao(razao: number): string {
  return `${(Math.floor(razao * 10) / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1 })}:1`
}
