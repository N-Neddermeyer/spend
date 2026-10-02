-- nome_chave: nome normalizado em pt-BR pelo app (core/texto.ts); garante unicidade
-- sem diferenciar maiúsculas também em letras acentuadas, o que COLLATE NOCASE não faz.
CREATE TABLE categorias (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL CHECK (length(trim(nome)) > 0),
  nome_chave TEXT NOT NULL UNIQUE,
  cor TEXT CHECK (cor IS NULL OR cor GLOB '#[0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f][0-9a-f]')
) STRICT;

CREATE TABLE gastos_fixos (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL CHECK (length(trim(nome)) > 0),
  valor INTEGER NOT NULL CHECK (valor > 0),
  dia_vencimento INTEGER NOT NULL CHECK (dia_vencimento BETWEEN 1 AND 31),
  categoria_id INTEGER NOT NULL REFERENCES categorias (id) ON DELETE RESTRICT,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1))
) STRICT;

CREATE INDEX gastos_fixos_categoria ON gastos_fixos (categoria_id);
