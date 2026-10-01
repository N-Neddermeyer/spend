import type { ParametrosInss, ParametrosIrrf } from '../../shared/schemas/impostos'

// Cópia para testes da carga oficial em migrations/003_impostos_2026.sql (valores do usuário).
export const INSS_2026: ParametrosInss = {
  faixas: [
    { ate: 162100, aliquotaPontosBase: 750 },
    { ate: 290284, aliquotaPontosBase: 900 },
    { ate: 435427, aliquotaPontosBase: 1200 },
    { ate: 847555, aliquotaPontosBase: 1400 },
  ],
}

export const IRRF_2025_05: ParametrosIrrf = {
  faixas: [
    { ate: 242880, aliquotaPontosBase: 0, deducao: 0 },
    { ate: 282665, aliquotaPontosBase: 750, deducao: 18216 },
    { ate: 375105, aliquotaPontosBase: 1500, deducao: 39416 },
    { ate: 466468, aliquotaPontosBase: 2250, deducao: 67549 },
    { ate: null, aliquotaPontosBase: 2750, deducao: 90873 },
  ],
  deducaoPorDependente: 18959,
  descontoSimplificado: 60720,
  redutor: null,
}

export const IRRF_2026: ParametrosIrrf = {
  ...IRRF_2025_05,
  redutor: {
    isencaoTotalAte: 500000,
    reducaoMaximaIsencao: 31289,
    reducaoParcialAte: 735000,
    constante: 97862,
    coeficienteMilionesimos: 133145,
  },
}
