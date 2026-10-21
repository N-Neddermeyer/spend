import type { Tema } from '../../shared/schemas/tema'

// O tema é só o atributo data-tema no <html>; as cores ficam em tokens.css (T-26, D45).
export function aplicarTema(tema: Tema): void {
  if (tema === 'padrao') delete document.documentElement.dataset['tema']
  else document.documentElement.dataset['tema'] = tema
}

// Valor atual de um token (já com o tema aplicado), para o seletor de cor e o aviso de contraste.
export function corDoToken(token: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim()
}
