-- origem_wishlist_id: sem chave estrangeira por enquanto; a tabela wishlist chega na Fase 2.
CREATE TABLE parcelados (
  id INTEGER PRIMARY KEY,
  descricao TEXT NOT NULL CHECK (length(trim(descricao)) > 0),
  valor_total INTEGER NOT NULL CHECK (valor_total > 0),
  num_parcelas INTEGER NOT NULL CHECK (num_parcelas BETWEEN 1 AND 120 AND valor_total >= num_parcelas),
  data_primeira_parcela TEXT NOT NULL CHECK (data_primeira_parcela GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  origem_wishlist_id INTEGER,
  quitado_em TEXT CHECK (quitado_em IS NULL OR quitado_em GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]')
) STRICT;
