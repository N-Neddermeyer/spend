import { describe, expect, it } from 'vitest'
import { contraste, CONTRASTE_TEXTO } from '../../core/tema/contraste'
import css from './tokens.css?raw'

// `--cor-x: #rrggbb;` ou `var(--cor-y)` de um bloco de tokens.css (:root ou [data-tema='...']).
function bloco(seletor: string): Map<string, string> {
  const inicio = css.indexOf(`${seletor} {`)
  if (inicio < 0) throw new Error(`Bloco ${seletor} não encontrado`)
  const corpo = css.slice(inicio, css.indexOf('\n}', inicio))
  return new Map([...corpo.matchAll(/--cor-([a-z0-9-]+):\s*(#[0-9a-f]{6}|var\(--cor-[a-z0-9-]+\));/g)].map(([, nome, cor]) => [nome ?? '', cor ?? '']))
}

// var(--cor-y) vira o valor de y no próprio tema (como no navegador).
function resolver(cores: Map<string, string>): Map<string, string> {
  const valor = (cor: string): string => (cor.startsWith('var(') ? valor(cores.get(cor.slice('var(--cor-'.length, -1)) ?? '') : cor)
  return new Map([...cores].map(([nome, cor]) => [nome, valor(cor)]))
}

const PADRAO = bloco(":root,\n[data-tema='padrao']")
// Claro e Escuro sobrescrevem o Padrão; o que não redefinem vem dele.
const TEMAS = {
  padrao: resolver(PADRAO),
  claro: resolver(new Map([...PADRAO, ...bloco("[data-tema='claro']")])),
  escuro: resolver(new Map([...PADRAO, ...bloco("[data-tema='escuro']")])),
}

const ACENTOS = ['ciano', 'menta', 'ambar', 'coral', 'rosa', 'violeta', 'ceu']
// Pares de texto que a interface usa (comentário do topo de tokens.css).
const PARES: [string, string][] = [
  ['texto', 'fundo'],
  ['texto', 'superficie'],
  ['texto', 'superficie-2'],
  ['texto', 'destaque'],
  ['texto', 'fundo-profundo'],
  ['texto-suave', 'fundo'],
  ['texto-suave', 'superficie'],
  ['texto-suave', 'superficie-2'],
  ...ACENTOS.map((acento): [string, string] => [acento, 'superficie']),
  // Botão primário: gradiente ciano → menta com --cor-sobre-acento.
  ['sobre-acento', 'ciano'],
  ['sobre-acento', 'menta'],
]

describe.each(Object.entries(TEMAS))('tema %s (T-26)', (_nome, cores) => {
  it.each(PARES)('%s sobre %s ≥ 4,5:1', (frente, fundo) => {
    const a = cores.get(frente)
    const b = cores.get(fundo)
    expect(a, frente).toBeDefined()
    expect(b, fundo).toBeDefined()
    expect(contraste(a ?? '', b ?? '')).toBeGreaterThanOrEqual(CONTRASTE_TEXTO)
  })
})
