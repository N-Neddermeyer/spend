-- Valores informados pelo usuário em 2026-10-01 (D6). Centavos e alíquotas em pontos-base
-- (750 = 7,5%); coeficiente do redutor em milionésimos (133145 = 0,133145).

INSERT INTO tabelas_impostos (tipo, vigente_desde, parametros) VALUES
('INSS', '2026-01-01', json('{
  "faixas": [
    { "ate": 162100, "aliquotaPontosBase": 750 },
    { "ate": 290284, "aliquotaPontosBase": 900 },
    { "ate": 435427, "aliquotaPontosBase": 1200 },
    { "ate": 847555, "aliquotaPontosBase": 1400 }
  ]
}')),
('IRRF', '2025-05-01', json('{
  "faixas": [
    { "ate": 242880, "aliquotaPontosBase": 0, "deducao": 0 },
    { "ate": 282665, "aliquotaPontosBase": 750, "deducao": 18216 },
    { "ate": 375105, "aliquotaPontosBase": 1500, "deducao": 39416 },
    { "ate": 466468, "aliquotaPontosBase": 2250, "deducao": 67549 },
    { "ate": null, "aliquotaPontosBase": 2750, "deducao": 90873 }
  ],
  "deducaoPorDependente": 18959,
  "descontoSimplificado": 60720,
  "redutor": null
}')),
('IRRF', '2026-01-01', json('{
  "faixas": [
    { "ate": 242880, "aliquotaPontosBase": 0, "deducao": 0 },
    { "ate": 282665, "aliquotaPontosBase": 750, "deducao": 18216 },
    { "ate": 375105, "aliquotaPontosBase": 1500, "deducao": 39416 },
    { "ate": 466468, "aliquotaPontosBase": 2250, "deducao": 67549 },
    { "ate": null, "aliquotaPontosBase": 2750, "deducao": 90873 }
  ],
  "deducaoPorDependente": 18959,
  "descontoSimplificado": 60720,
  "redutor": {
    "isencaoTotalAte": 500000,
    "reducaoMaximaIsencao": 31289,
    "reducaoParcialAte": 735000,
    "constante": 97862,
    "coeficienteMilionesimos": 133145
  }
}'));
