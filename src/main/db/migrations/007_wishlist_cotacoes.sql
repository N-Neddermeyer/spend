-- especificacao e ofertas: JSON validado pelo app na leitura (zod), aqui só exigido como JSON válido.
CREATE TABLE wishlist (
  id INTEGER PRIMARY KEY,
  item TEXT NOT NULL CHECK (length(trim(item)) > 0),
  prioridade TEXT NOT NULL DEFAULT 'media' CHECK (prioridade IN ('alta', 'media', 'baixa')),
  prazo_desejado TEXT CHECK (prazo_desejado IS NULL OR prazo_desejado GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
  status TEXT NOT NULL DEFAULT 'desejado' CHECK (status IN ('desejado', 'comprado', 'desistiu')),
  especificacao TEXT CHECK (especificacao IS NULL OR json_valid(especificacao)),
  criado_em TEXT NOT NULL CHECK (criado_em GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
) STRICT;

-- Valores em centavos. Excluir o item apaga o histórico de cotações dele.
CREATE TABLE cotacoes (
  id INTEGER PRIMARY KEY,
  wishlist_id INTEGER NOT NULL REFERENCES wishlist (id) ON DELETE CASCADE,
  consulta TEXT NOT NULL CHECK (length(trim(consulta)) > 0),
  fonte TEXT NOT NULL CHECK (fonte IN ('google', 'apify')),
  minimo INTEGER NOT NULL CHECK (minimo > 0),
  media INTEGER NOT NULL CHECK (media >= minimo),
  mediana INTEGER NOT NULL CHECK (mediana >= minimo),
  maximo INTEGER NOT NULL CHECK (maximo >= media AND maximo >= mediana),
  fontes TEXT NOT NULL CHECK (json_valid(fontes)),
  consultado_em TEXT NOT NULL
) STRICT;

CREATE INDEX cotacoes_wishlist ON cotacoes (wishlist_id, consultado_em);
