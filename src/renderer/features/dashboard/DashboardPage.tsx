import { Card } from '../../ui/Card'
import { Aviso } from '../../ui/Mensagem'
import { Pagina } from '../../ui/Pagina'
import estilos from './DashboardPage.module.css'

const RESUMO = ['Líquido', 'Comprometido', 'Sobra']

export default function DashboardPage() {
  return (
    <Pagina titulo="Dashboard">
      <div className={estilos.cards}>
        {RESUMO.map((titulo) => (
          <Card key={titulo} titulo={titulo}>
            <p className={estilos.vazio}>—</p>
          </Card>
        ))}
      </div>
      <div className={estilos.dica}>
        <Card>
          <Aviso>Cadastre sua renda para ver o resumo do mês.</Aviso>
        </Card>
      </div>
    </Pagina>
  )
}
