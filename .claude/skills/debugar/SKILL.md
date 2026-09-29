---
name: debugar
description: Procedimento para investigar e corrigir bugs no app Electron (main, preload, renderer, SQLite ou agente Ollama). Use quando algo não funciona ou há erro reportado.
---
# Debugar

## 1. Localize o processo
Descubra onde o erro acontece antes de mexer em código:
- **Main** — erro no terminal onde rodou `npm run dev`. Banco, IPC handlers, Ollama.
- **Renderer** — erro no DevTools da janela (Ctrl+Shift+I). React, estado, formatação.
- **Preload/IPC** — "is not a function" ou `undefined` na API exposta; confira nome do canal nos dois lados.

## 2. Reproduza com teste
Se o bug envolve cálculo, escreva primeiro um teste Vitest que falha reproduzindo o problema. Só depois corrija.

## 3. Checagens específicas
- **Valores errados** — procure float, arredondamento ou mistura de reais e centavos.
- **SQLite** — abra o `.db` em `app.getPath('userData')` e confira os dados reais; veja se a migração rodou (`PRAGMA user_version`).
- **Agente** — confira se o Ollama está rodando (`curl http://localhost:11434/api/tags`), se o modelo está baixado e logue o prompt e a resposta crua antes do parse.
- **Lentidão no agente** — confira se o modelo cabe na VRAM (`ollama ps` mostra % em GPU/CPU).

## 4. Corrija o mínimo
Mude só o necessário para o bug. Não refatore junto.

## 5. Valide
Rode o subagente `testador`. Explique em 2–3 frases a causa raiz e a correção.
