import { useEffect, useState } from 'react'

export function App() {
  const [statusIpc, setStatusIpc] = useState('verificando IPC…')

  useEffect(() => {
    window.api
      .invocar('app:ping', { mensagem: 'renderer' })
      .then((resultado) => setStatusIpc(resultado.ok ? resultado.dados.resposta : `erro: ${resultado.erro}`))
      .catch((erro: unknown) => setStatusIpc(`erro: ${String(erro)}`))
  }, [])

  return (
    <main>
      <h1>SPEND</h1>
      <p>{statusIpc}</p>
    </main>
  )
}
