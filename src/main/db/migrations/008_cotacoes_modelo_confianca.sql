-- T-20: quem conferiu as ofertas (null = filtro por termos, D34) e se a cotação teve menos de 3 preços.
ALTER TABLE cotacoes ADD COLUMN modelo TEXT CHECK (modelo IS NULL OR length(trim(modelo)) > 0);
ALTER TABLE cotacoes ADD COLUMN baixa_confianca INTEGER NOT NULL DEFAULT 0 CHECK (baixa_confianca IN (0, 1));

-- Cotações antigas: a confiança sai do número de ofertas gravadas.
UPDATE cotacoes SET baixa_confianca = json_array_length(fontes) < 3;
