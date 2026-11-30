# CLAUDE.md — App de Controle de Gastos Pessoal

## Visão geral
App **local e pessoal** (um único usuário) para planejar finanças, no desktop (Windows) e no celular (Android, D48):
- Renda: salário bruto → descontos (INSS/IRRF) → líquido
- Gastos fixos mensais
- Compras parceladas (comprometimento da renda futura)
- Wishlist: itens que o usuário pensa em comprar, com **agente de IA local** que entende o produto e faz cotação de preço médio

Fora do escopo (não implementar sem pedido explícito): gastos variáveis do dia a dia, sincronização ou armazenamento de dados na nuvem, login, iOS, investimentos. (O LLM na Ollama Cloud e a busca de preços são as únicas chamadas externas, e só no desktop; nenhum dado financeiro sai do computador nem do celular.)

## Stack
- **Electron** + **React** + **TypeScript** (Vite)
- **SQLite** via `better-sqlite3` (arquivo local em `app.getPath('userData')`)
- **Ollama Cloud** (`https://ollama.com`, chave em Configurações) para o agente, modelo `gpt-oss:20b` (D35); URL e modelo ficam em `config`, então um Ollama local também funciona
- Testes: **Vitest**
- Node 20 global (D8; sem fnm)
- **Mobile (D48):** Capacitor 7 (o 8 exige Node 22) gerando app Android; banco do celular no **sql.js** com o arquivo gravado pelo `@capacitor/filesystem` (D49). JDK 21 só do projeto, em `.tools/jdk-21` (fora do git); o Java global da máquina não é usado

## Arquitetura
- **Main process** é dono do banco, das chamadas ao Ollama e da busca web (inclusive a janela oculta do Google Shopping). Nunca acessar SQLite ou rede pelo renderer.
- **No celular** não há main nem preload: `src/mobile/` monta o `window.api` com o mesmo contrato de `shared/ipc.ts` e roda os handlers e repositórios no próprio app. O renderer continua sem importar `main/` nem o banco. Banco independente do PC; agente e cotação só no desktop (D48).
- **Renderer** (React) fala com o main só via IPC exposto no `preload` com `contextBridge`. `nodeIntegration: false`, `contextIsolation: true`.
- Lógica financeira pura em `src/core/` (sem Electron, sem I/O) para ser testável.

```
src/
  main/        # Electron main: db, ipc handlers, agente
  preload/     # contextBridge
  renderer/    # React (telas e componentes)
  core/        # cálculos financeiros puros + testes
  agent/       # fluxo do agente, prompts, providers de busca
```

## Regras críticas
1. **Dinheiro sempre em centavos (inteiro).** Nunca usar float para valores monetários. Formatar para BRL só na UI.
2. **Tabelas de INSS e IRRF ficam no banco (tabela `tabelas_impostos`, com vigência), nunca hardcoded.** Elas mudam por ano. Se não souber os valores vigentes, perguntar ao usuário em vez de inventar.
3. **Todo cálculo em `src/core/` precisa de teste unitário** antes de ser usado na UI.
4. Não adicionar dependências novas sem perguntar.
5. Datas em ISO (`YYYY-MM-DD`); competência mensal como `YYYY-MM`.
6. UI em **português do Brasil**.

## Modelo de dados (base)
- `renda` — salario_bruto, vigente_desde (histórico para aumentos)
- `tabelas_impostos` — tipo (INSS/IRRF), faixas (JSON), vigente_desde
- `gastos_fixos` — nome, valor, dia_vencimento, categoria, ativo
- `parcelados` — descricao, valor_total, num_parcelas, data_primeira_parcela, origem_wishlist_id (nullable)
- `wishlist` — item, especificacao (JSON refinado pelo agente), prioridade, prazo_desejado, status (desejado | comprado | desistiu)
- `cotacoes` — wishlist_id, minimo, media, mediana, maximo, fontes (JSON: loja, url, preço), consultado_em
- `config` — chave/valor (modelo Ollama, taxa CDI, limite de comprometimento etc.)

Ao marcar item da wishlist como comprado, perguntar se foi à vista ou parcelado e criar o registro correspondente.

## Agente de cotação
Fluxo em etapas, cada chamada ao LLM com **saída JSON validada** (schema via `zod`; formato `format` do Ollama):
1. **Desambiguação** — prompt em `src/agent/prompts/desambiguacao.md` (D36): uma pergunta curta por vez sobre o que muda o preço (marca, modelo, capacidade, voltagem, cor quando relevante); "tanto faz" pula a pergunta.
2. **Especificação** — a resposta final da desambiguação já é a consulta de busca. Limite de 4 chamadas por cotação (3 perguntas + consulta), garantido pelo código.
3. **Busca** — em `src/agent/search/` (D4): Google Shopping lido numa janela oculta do Electron (captcha mostrado ao usuário quando aparecer); reserva via Apify (`damilo/google-shopping-apify`, teto de 6 itens) só com token configurado, guardado com `safeStorage`. O LLM não inventa preço: preços vêm só de resultados de busca.
4. **Extração e agregação** — o LLM confere as ofertas contra a especificação e indica quais valem, sem alterar preço; o **código** (não o LLM) descarta outliers e calcula mínimo/média/mediana/máximo. Já existe a cotação simples sem LLM (D34): o código aceita só ofertas com todos os termos digitados e mostra a média e a mais barata.
5. **Persistência** — salva em `cotacoes` com data.

Regras do agente:
- Timeout e tratamento de erro em toda chamada ao Ollama; mostrar na UI se o Ollama não estiver rodando.
- Prompts ficam em `src/agent/prompts/`, versionados, nunca inline espalhados.
- Se o modelo retornar JSON inválido, tentar 1 vez de novo e depois reportar erro.

## Fases (seguir em ordem; não pular)
1. **Núcleo** — renda + cálculo INSS/IRRF, gastos fixos, parcelados, dashboard com sobra projetada 12 meses.
2. **Wishlist + agente** — desambiguação, cotação, histórico de preços.
3. **Inteligência** — "posso comprar?" (simulação de impacto), à vista × parcelado com CDI, limite de comprometimento, re-cotação e alerta de queda.

## Comandos
- `npm run dev` — app em modo dev
- `npm test` — testes (Vitest)
- `npm run lint` / `npm run typecheck`
- `npm run build` — gera instalador
- `npm run mobile:build` — build do React para o celular + `cap sync android`
- `npm run mobile:apk` — APK de debug em `android/app/build/outputs/apk/debug/` (usa o JDK de `.tools/jdk-21`)

## Decisões em aberto
- Nenhuma no momento
