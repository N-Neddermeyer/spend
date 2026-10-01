CREATE TABLE renda (
  id INTEGER PRIMARY KEY,
  salario_bruto INTEGER NOT NULL CHECK (salario_bruto > 0),
  vigente_desde TEXT NOT NULL UNIQUE CHECK (vigente_desde GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
) STRICT;
