import { Suspense, useState } from 'react'
import { Logo } from './ui/Logo'
import { TELAS, type IdTela } from './app/telas'
import estilos from './App.module.css'

export function App() {
  const [idAtual, setIdAtual] = useState<IdTela>('dashboard')
  const tela = TELAS.find((candidata) => candidata.id === idAtual) ?? TELAS[0]
  const Conteudo = tela.componente

  return (
    <div className={estilos.shell}>
      <nav className={estilos.menu} aria-label="Navegação principal">
        <div className={estilos.marca}>
          <Logo />
          <span className={estilos.nome}>SPEND</span>
        </div>
        {TELAS.map(({ id, rotulo, icone: Icone, tom }) => (
          <button
            key={id}
            type="button"
            className={estilos.item}
            data-tom={tom}
            aria-current={id === idAtual ? 'page' : undefined}
            onClick={() => setIdAtual(id)}
          >
            <Icone aria-hidden />
            {rotulo}
          </button>
        ))}
        <span className={estilos.pinheiro} aria-hidden />
      </nav>
      <main className={estilos.conteudo}>
        <div className={estilos.coluna}>
          <Suspense fallback={null}>
            <Conteudo />
          </Suspense>
        </div>
      </main>
    </div>
  )
}
