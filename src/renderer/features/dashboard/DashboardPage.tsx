import { Card } from '../../ui/Card'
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
      <p className={estilos.dica}>Cadastre sua renda para ver o resumo do mês.</p>
    </Pagina>
  )
}
