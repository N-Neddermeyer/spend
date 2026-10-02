import { Suspense, useState } from 'react'
import { Fundo } from './ui/Fundo'
import { Logo } from './ui/Logo'
import { TELAS, type IdTela } from './app/telas'
import estilos from './App.module.css'

export function App() {
  const [idAtual, setIdAtual] = useState<IdTela>('dashboard')
  const tela = TELAS.find((candidata) => candidata.id === idAtual) ?? TELAS[0]
  const Conteudo = tela.componente

  return (
    <>
      <Fundo />
      <div className={estilos.shell}>
        <nav className={estilos.menu} aria-label="Navegação principal">
          <span className={estilos.logo}>
            <Logo />
          </span>
          {TELAS.map(({ id, rotulo, icone: Icone }) => (
            <button
              key={id}
              type="button"
              className={estilos.item}
              aria-label={rotulo}
              title={rotulo}
              aria-current={id === idAtual ? 'page' : undefined}
              onClick={() => setIdAtual(id)}
            >
              <Icone aria-hidden />
            </button>
          ))}
        </nav>
        <main className={estilos.conteudo}>
          <Suspense fallback={null}>
            <Conteudo />
          </Suspense>
        </main>
      </div>
    </>
  )
}
