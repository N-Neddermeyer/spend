// Links das fontes de preço (T-21) abrem no navegador do sistema, nunca dentro do app.
// Só http(s): file:, javascript: e afins são ignorados.
export function linkExterno(url: string): string | null {
  try {
    const lido = new URL(url)
    return lido.protocol === 'https:' || lido.protocol === 'http:' ? lido.href : null
  } catch {
    return null
  }
}
