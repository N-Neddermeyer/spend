import '@fontsource-variable/inter'
import './theme/global.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { chamar } from './app/api'
import { aplicarTema } from './theme/tema'

const raiz = document.getElementById('root')
if (!raiz) throw new Error('Elemento #root não encontrado')

// O tema salvo vale antes do 1º desenho (sem piscar o Padrão); se a leitura falhar, fica o Padrão.
chamar('config:obterTema', {})
  .then(aplicarTema)
  .catch(() => undefined)
  .finally(() =>
    createRoot(raiz).render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
