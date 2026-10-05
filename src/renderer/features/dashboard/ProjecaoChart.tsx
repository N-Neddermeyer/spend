import { formatarCompetenciaCurta } from '../../../core/competencia'
import { formatarReais } from '../../../core/money'
import type { ResumoMes } from '../../../shared/schemas/dashboard'
import estilos from './DashboardPage.module.css'

// Barras em CSS (sem biblioteca): altura proporcional à maior sobra em módulo do período.
// Positivas sobem da linha de base, negativas descem; meses sem cálculo ficam vazios.
const semCalculo = (mes: ResumoMes) => mes.aviso?.tipo === 'sem-tabela'

export function ProjecaoChart({ meses }: { meses: ResumoMes[] }) {
  // Meses sem tabela têm sobra fictícia (−comprometido); fora da escala.
  const maior = Math.max(1, ...meses.filter((mes) => !semCalculo(mes)).map((mes) => Math.abs(mes.sobra)))

  return (
    <ol className={estilos.projecao} aria-label="Sobra projetada para os próximos 12 meses">
      {meses.map((mes) => {
        const semCalculoNoMes = semCalculo(mes)
        const altura = `${(Math.abs(mes.sobra) / maior) * 100}%`
        const texto = semCalculoNoMes ? 'sem tabela de imposto' : `sobra ${formatarReais(mes.sobra)}`
        return (
          <li key={mes.competencia} className={estilos.mesProjecao} title={`${formatarCompetenciaCurta(mes.competencia)}: ${texto}`}>
            <span className={estilos.metadePositiva}>
              {!semCalculoNoMes && mes.sobra > 0 && <span className={estilos.barra} style={{ height: altura }} />}
            </span>
            <span className={estilos.metadeNegativa}>
              {!semCalculoNoMes && mes.sobra < 0 && <span className={estilos.barraNegativa} style={{ height: altura }} />}
            </span>
            <span className={estilos.rotuloMes}>{formatarCompetenciaCurta(mes.competencia)}</span>
          </li>
        )
      })}
    </ol>
  )
}
