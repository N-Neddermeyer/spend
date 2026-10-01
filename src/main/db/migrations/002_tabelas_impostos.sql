CREATE TABLE tabelas_impostos (
  id INTEGER PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('INSS', 'IRRF')),
  vigente_desde TEXT NOT NULL CHECK (vigente_desde GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  parametros TEXT NOT NULL CHECK (json_valid(parametros)),
  UNIQUE (tipo, vigente_desde)
) STRICT;
