# PLAN — SPEND

## Como usar este plano
- Execute **uma task por vez**, na ordem, e só quando for pedido ("execute a próxima task").
- Uma task só termina quando cumpre a Definição de pronto (SPEC §6): `testador` ✅ em typecheck, lint e testes, e `revisor` aprovado. Depois disso, marque `[x]`; o commit e o push são feitos pelo usuário (sugestão de mensagem: `T-XX: título`).
- Toda decisão tomada que não esteja no SPEC.md vira **uma linha** na seção *Decisões*.
- IDs nunca são renumerados. Para inserir uma task, use sufixo (`T-05a`). Para cancelar, marque `[-]`.
- Tasks com decisão pendente (D-x) não começam antes de a decisão ser tomada.

Status: `[ ]` a fazer · `[~]` em andamento · `[x]` concluída · `[-]` cancelada

---

## Decisões

| # | Tema | Decisão | Status |
|---|---|---|---|
| D1 | Regime do mês | Caixa: gasto conta no mês do vencimento, renda no mês em que entra (salário do mês M entra em M+1; deslocamento aplicado no core do dashboard, T-13) | aprovada |
| D4 | Provider de busca (opção C, revista em 2026-10-08) | **Principal:** Google Shopping lido numa janela oculta do Electron (sessão própria `persist:busca-precos`, UA de Chrome, sem permissões nem downloads), de graça; o texto renderizado é lido por padrão de linhas (título, preço, loja), não por classes CSS. Captcha do Google: a janela aparece para o usuário resolver (até 2 min). **Reserva:** Google Shopping via Apify (`damilo/google-shopping-apify`, teto de 6 itens = US$ 0,021 por `maxTotalChargeUsd`), só com token configurado e se o Google falhar ou vier vazio. Token em Configurações, cifrado com `safeStorage`. Descartados: busca orgânica do Google (quase sem preço), Bing Shopping (não achou o modelo pedido; 54 de 56 ofertas de uma loja só), `requests`/BeautifulSoup (Google exige JavaScript) | aprovada |
| D5 | Modelo padrão | `qwen3:4b`; reavaliar na T-20 contra `qwen3:8b` | substituída pela D35 |
| D6 | Carga das tabelas de imposto | Valores vigentes, informados pelo usuário, entram como migração de dados (um ano = uma migração) | aprovada |
| D7 | Compra à vista da wishlist | Vira parcelado de 1× na competência da compra | proposta |
| D8 | Node e Electron (T-01) | Node 20 global (sem fnm) por escolha do usuário; por isso Electron fixado na 39, última compatível, já fora da janela de suporte | aprovada |
| D9 | Config do ESLint (T-01) | `eslint.config.mjs`, porque o package não é `"type": "module"` (main/preload saem em CJS, exigido pelo preload com sandbox) | aprovada |
| D10 | Competência (T-04) | Utilitários `YYYY-MM` em `core/competencia.ts`, separados de `vigencia.ts`, porque parcelados e projeção também usam | aprovada |
| D11 | Reajuste no meio do mês (T-04) | Valor com `vigenteDesde` no dia 15 vale para a competência inteira. Confirmado pelo usuário | aprovada |
| D12 | Formato do IPC (T-02) | Preload expõe só `invocar(canal, entrada)`, com import apenas de tipo (sandbox não carrega zod); o main valida canal, entrada e saída e sempre responde `Resultado` (`{ok, dados}` ou `{ok:false, erro}`) em vez de lançar erro | aprovada |
| D13 | zod (T-02) | `zod` 4.6.5 fixado; previsto na stack do SPEC §2 | aprovada |
| D14 | Erros no main (T-02) | Só `ErroParaUsuario` chega ao renderer com a mensagem original; demais erros viram mensagem genérica e são registrados com `console.error` (único console liberado, só no main). IPC recusa origem diferente do renderer | aprovada |
| D15 | ABI do better-sqlite3 (T-03) | `.npmrc` com `runtime=electron` + `target=<versão do Electron>` faz o npm baixar o binário pré-compilado do Electron (não há VS Build Tools na máquina). `npm test` roda o Vitest pelo Node do Electron (`scripts/test.mjs`). **Ao atualizar o Electron, atualizar o `target` do `.npmrc`.** `@electron/rebuild` dispensado | aprovada |
| D16 | Migrações (T-03) | SQL embutido no build via `import.meta.glob`; todas as pendentes numa transação só; tabelas `STRICT`; app recusa banco de versão mais nova; backup automático `spend.db.vN-<timestamp>.bak` (VACUUM INTO) antes de migrar banco existente | aprovada |
| D17 | Coluna de impostos (T-06) | `tabelas_impostos.parametros` (JSON) em vez de `faixas`: o IRRF guarda também dedução por dependente, desconto simplificado e redutor. Alíquotas em pontos-base (750 = 7,5%), coeficiente em milionésimos | aprovada |
| D18 | Vigência do IRRF (T-06) | Faixas de 2025-05 e redutor de 2026-01 viram duas linhas de IRRF (2025-05-01 sem redutor, 2026-01-01 com redutor) | aprovada |
| D19 | Redutor do IRRF (T-07) | Calculado sobre o rendimento tributável bruto; `irrf = max(0, imposto_tabela − max(0, redução))`; vale também para o 13º (informado pelo usuário) | aprovada |
| D20 | Arredondamento (T-07) | Meio para cima, uma vez só por valor calculado (`dividirArredondando` em `core/money.ts`). INSS: soma exata de todas as faixas e arredonda no total. IRRF: arredonda base × alíquota antes de subtrair a parcela a deduzir; redução limitada ao imposto de tabela | aprovada |
| D21 | Dependentes do IRRF (T-08) | Valor único em `config` (`dependentes_irrf`), sem histórico; lido via `shared/defaults.ts` | aprovada |
| D22 | Detalhe da renda (T-08, revisto na T-13) | Tela de Renda mostra o salário recebido no mês selecionado (trabalhado no anterior), pelo mesmo cálculo do dashboard (`salarioRecebidoNoMes` em `core/renda`, D30); renderer acessa o main só por `renderer/app/api.ts` (`chamar`) | aprovada |
| D23 | Gasto fixo (T-09) | Um valor só por gasto, sem histórico de vigência: reajuste = editar o valor. Categoria com nome único sem diferenciar maiúsculas, inclusive acentuadas (coluna `nome_chave` normalizada em pt-BR por `core/texto.ts`, pois `COLLATE NOCASE` só cobre ASCII), listada em ordem pt-BR, e `cor` opcional `#rrggbb` (normalizada para minúsculas); exclusão de categoria em uso é bloqueada com mensagem | aprovada |
| D24 | Erros de domínio (T-09) | `ErroParaUsuario` movido para `main/erros.ts` (repositories lançam sem depender do IPC); `ehErroSqlite(erro, código)` em `db/connection.ts` traduz violações de UNIQUE/FK | aprovada |
| D25 | Padrões do renderer (T-10) | Extraídos no 2º uso: `app/useCarregar` (carga + recarga após alteração), `mensagemDeErro` em `app/api.ts`, `ui/BotaoExcluir` (confirmação dentro da página), `ui/Mensagem` (`MensagemErro` e `Aviso`) e `formatarParaEdicao` em `core/money`. Categoria nova criada no próprio formulário do gasto | aprovada |
| D26 | Visual geométrico (pedido do usuário) | Fundo fixo (`ui/Fundo`): símbolo da árvore de `arvore-simbolo.svg` redesenhado com tokens (`--cor-arvore`, `--cor-superficie`), centro no meio da borda direita, 110vh (formas geométricas do fundo removidas a pedido do usuário). Profundidade por bloco deslocado sem desfoque (`box-shadow` 0 blur) em cards e item ativo do menu; raio 4px; títulos com cubo; mensagens e títulos sempre sobre fundo opaco (contraste AA) | substituída pela D33 |
| D27 | Quitação antecipada (T-11) | Campo opcional `quitadoEm` (competência): nesse mês sai o saldo restante inteiro numa parcela de quitação e nada depois; meses anteriores não mudam. Sem desconto por antecipação por enquanto (pode virar um "valor pago na quitação" depois) | proposta |
| D28 | Teto de valores (T-11) | `VALOR_MENSAL_MAXIMO` renomeado para `VALOR_MAXIMO` (R$ 10 milhões), usado em salário, gasto fixo e valor total de parcelado | aprovada |
| D29 | Tela de parcelados (T-12) | Quitação feita pela tela na competência selecionada (confirmação na página), com "Desfazer quitação" nos encerrados; editar mantém a quitação. Edição preserva `quitadoEm` e `origemWishlistId` gravados (servidor ignora os do formulário). Lista "Em andamento" pelo término (com "quitação em <mês>" se marcada para o futuro) e "Encerrados" separada. Extraídos no 2º uso: `ui/BotaoConfirmar` (base do `BotaoExcluir`), `app/datas.ts` (`competenciaDeHoje`) e `ui/layout.module.css` (formulário, lista, nota, total) | aprovada |
| D30 | Salário no regime de caixa (T-13) | Salário recebido em M = salário vigente em M−1 (cálculo único `salarioRecebidoNoMes` em `core/renda`, usado pela tela de Renda e pelo dashboard). INSS pela tabela de M−1 (competência trabalhada); IRRF pela tabela de M (data do pagamento) — assim o salário de dez/2025 pago em jan/2026 já tem o redutor. Sobra negativa no Sankey vira nó "Déficit" entrando no Líquido; ligações zeradas são omitidas; sem tabela de imposto o Sankey fica vazio (a T-14 mostra o aviso) | proposta |
| D31 | Gráficos do dashboard (T-14) | Sankey com `recharts` 3.10.1 (stack do SPEC) carregado via `React.lazy` fora do chunk inicial; nós e ligações desenhados por componentes próprios com cores `var(--token)` e rótulo em 2 linhas; "% do líquido" só nos destinos do líquido. Projeção em barras CSS (sem biblioteca): positivas sobem, déficit desce só com contorno. Nós com a escala `--cor-grafico-1..7` (todas ≥ 3:1 sobre o card). Sem tabela de imposto, Líquido e Sobra mostram "—" e o mês fica fora da escala das barras. JS do renderer: 250 KB gzip (meta 350 KB); o recharts 3 traz `@reduxjs/toolkit` interno (não é estado do app) | aprovada; cores dos nós e das barras substituídas pela D33 |
| D32 | Instalador (T-15) | `electron-builder` 26.15.3 (dev, aprovado pelo usuário), alvo NSIS com escolha de pasta, sem apagar `userData` ao desinstalar; `npm run build` = `electron-vite build` + `electron-builder --win`, saída em `dist/`. `npmRebuild: false` (binário do D15) e `.node` fora do asar. Ícone `build/icon.png` (512 px; o builder converte em .ico) gerado por `npx electron scripts/gerar-icone.mjs` a partir da logo (D33). O asar ainda leva as `dependencies` do renderer, que já estão no bundle; só `better-sqlite3` e `zod` são carregados em runtime pelo main | aprovada |
| D33 | Identidade visual moderna (T-15a, pedido do usuário) | Logo = carteira (`assets/carteira.svg`) e pinheiro (`assets/pinheiro.png`, do PNG enviado, reduzido a 600 px) usados como máscara CSS e pintados com tokens; o pinheiro fica no pé do menu lateral (agora com rótulos, 232 px). Acentos `--cor-ciano/menta/ambar/coral/rosa/violeta/ceu` (≥ 4.5:1 sobre o card) atribuídos por `data-tom` (`ui/tom.ts`): cada tela, card de resumo e nó do Sankey tem um tom (substitui a escala `--cor-grafico-*` da D31). Cards com faixa no tom, chip de ícone, raio 10 px e sombra suave; botão primário em gradiente ciano→menta; brilhos radiais no fundo; conteúdo centralizado até 1200 px. `ui/Fundo`, `ui/Cubo` e `arvore-simbolo.svg` removidos. SPEC §1.6 e RF-05 atualizados | aprovada |
| D34 | Cotação simples sem LLM (T-18a, pedido do usuário) | Oferta "bate" quando o título tem todos os termos digitados: sem acento e sem diferenciar maiúsculas, palavras de ligação ignoradas, número e unidade iguais (400L = 400 litros; 15 ≠ 150) e palavras e códigos aceitam continuação (BRM54JB aceita BRM54JBANA). Ofertas repetidas contam uma vez. Mostra **média** (pedido do usuário; a mediana com IQR fica para a T-20) e a mais barata. Sem persistência: o histórico entra com a T-17/T-21 | aprovada |
| D35 | LLM do agente (T-16, pedido do usuário) | Ollama Cloud (`https://ollama.com`, chave em Configurações cifrada com `safeStorage`) com o modelo `gpt-oss:20b`. URL e modelo ficam em `config` (`ollamaUrl`, `ollamaModelo`), então um Ollama local volta sem mudar código. Status verificado por `/api/tags` (modelo presente na conta). Testado em 2026-10-10: 1–6 s por resposta | aprovada |
| D36 | Fluxo de desambiguação (T-16, pedido do usuário) | Prompt do usuário em `prompts/desambiguacao.md`: uma pergunta por vez (marca, modelo, capacidade, voltagem, cor quando relevante), "tanto faz" pula, e a resposta final já é a consulta de busca; isso junta as etapas 1 e 2 do CLAUDE.md. Saída `{"s":"q","t"}` ou `{"s":"ok","q"}`. Limite de **4 chamadas por cotação** (3 perguntas + consulta) garantido pelo código: depois da 3ª pergunta, o schema da chamada só aceita a consulta final. A regra do CLAUDE.md (1 nova tentativa por JSON inválido) vale por chamada: pior caso de 8 requisições por cotação. Prompts em `prompts/desambiguacao.md` (do usuário) e `prompts/desambiguacao-limite.md` | aprovada |
| D37 | Resposta do gpt-oss (T-16) | O `gpt-oss:20b` às vezes devolve o JSON como chamada de ferramenta (`message.tool_calls[0].function.arguments`) com `content` vazio; o cliente usa os argumentos nesse caso. Visto em 2026-10-10, em ~60% das respostas com o prompt completo | aprovada |

---

## Fase 0 — Esqueleto

### T-01 · Scaffold, git e ferramentas
- [x] Concluída
- **Objetivo:** criar o projeto electron-vite (React + TS strict) com git, ESLint e Vitest configurados.
- **Arquivos:** `package.json`, `electron.vite.config.ts`, `tsconfig*.json`, `eslint.config.mjs`, `vitest.config.ts`
- **Depende de:** —
- **Aceite:**
  - `npm run dev` abre uma janela "SPEND" com `contextIsolation: true` e `nodeIntegration: false`.
  - O `testador` retorna ✅ em typecheck, lint e test (com um teste smoke).
  - O ESLint bloqueia `any`, `console.log` e imports proibidos entre camadas (SPEC §3).
  - `git init` feito, com o primeiro commit.

### T-02 · Contrato IPC tipado
- [x] Concluída
- **Objetivo:** fazer de `shared/ipc.ts` a fonte única dos canais, com o preload e o registro de handlers gerados a partir dele.
- **Arquivos:** `src/shared/ipc.ts`, `src/preload/index.ts`, `src/main/ipc/index.ts` + `.test.ts`, `src/main/ipc/app.ts`, `src/renderer/env.d.ts`
- **Depende de:** T-01
- **Aceite:**
  - O canal `app:ping` funciona de ponta a ponta, com tipos inferidos no renderer.
  - Entrada inválida é rejeitada pelo zod antes do handler (teste).
  - Nenhuma string de canal solta: fora de `shared/ipc.ts`, só literais checadas pelo tipo `NomeCanal`.

### T-03 · Banco e migrações
- [x] Concluída
- **Objetivo:** abrir o SQLite em `userData` e aplicar as migrações via `PRAGMA user_version`, em transação.
- **Arquivos:** `src/main/db/connection.ts`, `src/main/db/migrate.ts`, `src/main/db/migrate.test.ts`, `src/main/db/migrations/001_config.sql`, `.npmrc`, `scripts/test.mjs`
- **Depende de:** T-01
- **Aceite:**
  - As migrações são aplicadas uma única vez; migração com erro faz rollback (teste com banco em memória).
  - Os testes rodam com o `better-sqlite3` na ABI certa (a estratégia escolhida fica registrada em Decisões).

### T-04 · Dinheiro e vigência
- [x] Concluída
- **Objetivo:** criar `core/money.ts` (centavos, parse e formatação BRL, divisão sem perder centavo) e `core/vigencia.ts` (valor vigente numa competência).
- **Arquivos:** `src/core/money.ts`, `src/core/money.test.ts`, `src/core/competencia.ts`, `src/core/competencia.test.ts`, `src/core/vigencia.ts`, `src/core/vigencia.test.ts`
- **Depende de:** T-01
- **Aceite:**
  - `dividir(100000, 3)` retorna `[33334, 33333, 33333]`; o parse aceita "1234,5", "1.234,50" e "R$ 1.234,50".
  - `valorVigente(historico, '2026-10')` respeita reajustes; mês anterior ao primeiro registro retorna vazio.
  - Existe teste de virada de ano.

### T-05 · Tema, logo e shell
- [x] Concluída
- **Objetivo:** criar os tokens a partir de `#17292B` e `#376166`, a fonte Inter, a logo (moeda com "$") e o shell com navegação por estado entre telas placeholder.
- **Arquivos:** `src/renderer/theme/tokens.css`, `src/renderer/ui/Logo.tsx`, `src/renderer/ui/Money.tsx`, `src/renderer/ui/Card.tsx`, `src/renderer/App.tsx`
- **Depende de:** T-02, T-04
- **Aceite:**
  - O app abre no Dashboard vazio, com barra lateral (logo + ícones) e telas fora do Dashboard carregadas com `React.lazy`.
  - O `grep` de hex da SPEC §6 volta vazio; o contraste de texto é AA.
  - `<Money centavos={123456} />` mostra "R$ 1.234,56" usando `core/money`.

---

## Fase 1 — Núcleo

### T-06 · Impostos: dados
- [x] Concluída
- **Objetivo:** criar `tabelas_impostos` com vigência e um schema que suporte faixas, dedução por faixa, desconto simplificado e redutor do IRRF.
- **Arquivos:** `src/shared/schemas/impostos.ts`, `migrations/002_tabelas_impostos.sql`, `migrations/003_impostos_2026.sql`, `src/main/db/repositories/impostos.ts`
- **Depende de:** T-03, T-04
- **Aceite:**
  - Os valores de 2026 são **informados pelo usuário** antes da task, nunca inventados (D6).
  - O repository devolve a tabela vigente numa competência (teste).

### T-07 · Cálculo de INSS e IRRF
- [x] Concluída
- **Objetivo:** calcular o INSS progressivo com teto e o IRRF (base = bruto − INSS − dependentes; o mais vantajoso entre deduções legais e desconto simplificado; redutor).
- **Arquivos:** `src/core/impostos/inss.ts`, `inss.test.ts`, `irrf.ts`, `irrf.test.ts`, `tabelas-2026.fixture.ts`, `src/core/money.ts`
- **Depende de:** T-06
- **Aceite:**
  - Casos em cada faixa, no limite exato e acima do teto conferidos com calculadora oficial.
  - Casos isento, na faixa do redutor e acima dela conferidos com calculadora oficial (conferido pelo usuário em 2026-10-01: R$ 3.000, 5.000, 6.000 e 10.000).

### T-08 · Renda
- [x] Concluída
- **Objetivo:** cadastrar o salário bruto com vigência e mostrar bruto → INSS → IRRF → líquido.
- **Arquivos:** `src/shared/schemas/renda.ts`, `migrations/004_renda.sql`, `src/core/renda/renda.ts`, `src/main/db/repositories/renda.ts` + `config.ts`, `src/main/ipc/renda.ts`, `src/renderer/features/renda/RendaPage.tsx` + `useRenda.ts`, `src/renderer/ui/Button.tsx` + `Input.tsx`
- **Depende de:** T-05, T-07
- **Aceite:**
  - Um reajuste cria um registro novo sem apagar o histórico.
  - O detalhamento na tela bate com a T-07.
  - `Input` e `Button` são criados em `ui/` agora (primeiro uso).

### T-09 · Gastos fixos: dados
- [x] Concluída
- **Objetivo:** criar gastos fixos com categoria (`cor` opcional, RF-07), dia de vencimento e ativo/inativo, com total mensal no core.
- **Arquivos:** `src/shared/schemas/gastos-fixos.ts`, `src/core/gastos-fixos/gastos-fixos.ts` + `.test.ts`, `migrations/005_categorias_gastos_fixos.sql`, `src/main/db/repositories/gastos-fixos.ts` + `categorias.ts` (+ testes), `src/main/erros.ts`, `src/core/texto.ts`
- **Depende de:** T-03, T-04
- **Aceite:**
  - Gastos inativos ficam fora do total (teste).
  - Categoria com nome único e `cor` nula por padrão; não é possível apagar categoria em uso.

### T-10 · Gastos fixos: tela
- [x] Concluída
- **Objetivo:** criar IPC e tela para listar, criar, editar e inativar gastos fixos, com a categoria criada no próprio formulário.
- **Arquivos:** `src/main/ipc/gastos-fixos.ts` (+ teste), `src/renderer/features/gastos-fixos/GastosFixosPage.tsx`, `GastoFixoForm.tsx`, `useGastosFixos.ts`, `src/renderer/ui/Select.tsx` + `Checkbox.tsx` + `BotaoExcluir.tsx`, `src/renderer/app/useCarregar.ts`
- **Depende de:** T-08, T-09
- **Aceite:**
  - O total mensal na tela bate com o core.
  - Um único formulário serve para criar e editar.

### T-11 · Parcelados: core
- [x] Concluída
- **Objetivo:** gerar o cronograma de parcelas (valor e mês de cada uma), a parcela do mês e as restantes.
- **Arquivos:** `src/shared/schemas/parcelados.ts`, `src/core/parcelados/parcelados.ts`, `parcelados.test.ts`
- **Depende de:** T-04, D1
- **Aceite:**
  - A soma das parcelas é igual ao valor total exato.
  - O mês de término fica correto na virada de ano; competência depois do fim retorna 0.

### T-12 · Parcelados: dados e tela
- [x] Concluída
- **Objetivo:** criar migração (com `origem_wishlist_id` nullable), repository, IPC e tela com progresso (3/10) e mês de término.
- **Arquivos:** `migrations/006_parcelados.sql`, `src/main/db/repositories/parcelados.ts` (+ teste), `src/main/ipc/parcelados.ts` (+ teste), `src/renderer/features/parcelados/ParceladosPage.tsx` + `ParceladoForm.tsx` + `useParcelados.ts`, `src/renderer/ui/BotaoConfirmar.tsx`, `src/renderer/app/datas.ts`
- **Depende de:** T-10, T-11
- **Aceite:**
  - O CRUD funciona e a lista fica ordenada pelo término.
  - A quitação antecipada encerra as parcelas futuras.

### T-13 · Dashboard: core
- [~] Concluída
- **Objetivo:** gerar, com funções puras, o resumo do mês (líquido, comprometido, sobra), os nós e links do Sankey e a projeção de 12 meses.
- **Arquivos:** `src/core/dashboard/resumo.ts`, `fluxo.ts`, `projecao.ts`, `dashboard.test.ts`, `src/shared/schemas/dashboard.ts`
- **Depende de:** T-07, T-09, T-11
- **Aceite:**
  - A soma das saídas de cada nó do Sankey é igual à entrada; sobra negativa é sinalizada sem quebrar a estrutura.
  - A projeção reflete o fim de parcelas e reajustes futuros (testes).

### T-14 · Dashboard: tela
- [x] Concluída
- **Objetivo:** mostrar os 3 cards, o Sankey monocromático (recharts) e as barras da projeção, com seletor de mês.
- **Arquivos:** `src/main/ipc/dashboard.ts` (+ teste), `src/renderer/features/dashboard/DashboardPage.tsx`, `FluxoSankey.tsx`, `ProjecaoChart.tsx`, `useDashboard.ts`, `cores.ts`
- **Depende de:** T-08, T-12, T-13
- **Aceite:**
  - As cores vêm só dos tokens; o tooltip mostra valor e % do líquido.
  - Há um estado vazio que orienta a cadastrar a renda.
  - O handler IPC só chama o core, sem nenhum cálculo próprio.

### T-15 · Fechamento da Fase 1
- [x] Concluída
- **Objetivo:** medir as metas do SPEC §1.4 e gerar o instalador. O `electron-builder` precisa de aprovação.
- **Arquivos:** `electron-builder.yml`, `package.json`, `PLAN.md`
- **Depende de:** T-14
- **Aceite:**
  - Tabela com JS gzip, tempo de abertura, RAM e nº de dependências registrada neste arquivo; o que estourar a meta vira task.
  - `npm run build` gera um `.exe` que abre o app.
- **Medição (2026-10-05, build de produção empacotado, `dist/win-unpacked/SPEND.exe`):**

  | Métrica | Meta | Medido | Como |
  |---|---|---|---|
  | JS do renderer (gzip) | ≤ 350 KB | 246,5 KiB (252.443 B) — inicial 119,1 + Sankey lazy 118,9 + telas 8,5 KiB | `gzip -9` de cada `out/renderer/assets/*.js` |
  | Abertura a frio até o dashboard | ≤ 2 s | 0,70 s na 1ª execução; 0,54–0,62 s nas 4 seguintes | do `Start-Process` até a primeira pintura da janela (`ready-to-show`); os dados do dashboard chegam pelo IPC logo depois. Banco real com dados. A 1ª execução não é a frio de verdade, porque os arquivos estavam no cache do sistema logo após o build |
  | RAM em repouso | ≤ 200 MB | 115 MB | soma do *working set* privado dos 4 processos, 20 s após abrir (soma do *working set* bruto: 361 MB, conta as DLLs compartilhadas várias vezes) |
  | Dependências de produção | ≤ 10 | 7 | `dependencies` do `package.json` |

  Nenhuma meta estourou. Instalador NSIS: 97 MB; `app.asar`: 61 MB, a maior parte de libs do renderer que já vão no bundle do Vite (ver D32).

### T-15a · Identidade visual (pedido do usuário)
- [x] Concluída
- **Objetivo:** trocar logo e fundo pelos arquivos do usuário (carteira e pinheiro) nas cores do app e modernizar o visual com mais cores (D33).
- **Arquivos:** `src/renderer/theme/tokens.css` + `global.css`, `src/renderer/App.tsx` + `.module.css`, `src/renderer/app/telas.ts`, `src/renderer/ui/Logo.tsx` + `.module.css`, `Card`, `Pagina`, `Button`, `Input`, `Mensagem`, `Checkbox`, `tom.ts`, `src/renderer/assets/`, `features/dashboard/cores.ts` + `DashboardPage`, cards de resumo de Renda/Gastos fixos/Parcelados, `scripts/gerar-icone.mjs`, `build/icon.png`, `SPEC.md`
- **Depende de:** T-15
- **Aceite:**
  - O instalador e a janela usam o ícone da carteira; o menu mostra o pinheiro.
  - Nenhum hex fora de `tokens.css`; contraste dos acentos medido e registrado nos tokens.

---

## Fase 2 — Wishlist e agente

### T-16 · Cliente Ollama
- [x] Concluída
- **Objetivo:** criar o cliente da Ollama Cloud (D35) com timeout, verificação de status, URL, modelo e chave vindos de `config`, e saída JSON via `format` gerado do zod (`num_ctx` não se aplica à nuvem). Inclui a etapa de desambiguação com o prompt do usuário e o limite de 4 chamadas (D36), adiantada da T-19.
- **Arquivos:** `src/agent/ollama.ts` + `.test.ts`, `src/agent/prompts/desambiguacao.md`, `src/agent/etapas/desambiguacao.ts` + `.test.ts`, `src/shared/defaults.ts`, `src/shared/schemas/agente.ts`, `src/shared/ipc.ts`, `src/main/cofre.ts`, `src/main/ipc/agente.ts` + `.test.ts`, `src/main/index.ts`, `src/renderer/features/config/` (`ConfigPage`, `CartaoSegredo`)
- **Depende de:** T-02
- **Aceite:**
  - Com o Ollama desligado, a UI mostra uma mensagem clara.
  - JSON inválido gera 1 nova tentativa e depois erro (teste com `fetch` mockado).
  - Conversas reais com o `gpt-oss:20b` em 2026-10-10 (geladeira, iPhone 15 128GB, pneu aro 14, notebook pra programar) terminam em no máximo 4 chamadas; o produto já específico não gera pergunta.

### T-17 · Wishlist
- [ ] Concluída
- **Objetivo:** criar o CRUD da wishlist (prioridade, prazo, status) e a tabela `cotacoes`.
- **Arquivos:** `src/shared/schemas/wishlist.ts`, `migrations/007_wishlist_cotacoes.sql`, `src/main/db/repositories/wishlist.ts`, `src/main/ipc/wishlist.ts`, `src/renderer/features/wishlist/WishlistPage.tsx`
- **Depende de:** T-08
- **Aceite:**
  - Funciona com o Ollama desligado; é possível filtrar por status.
  - `especificacao` e `fontes` são validados com zod na leitura.

### T-18 · Provider de busca
- [ ] Concluída
- **Objetivo:** criar a interface `SearchProvider` e a implementação da D4 (Google Shopping via Apify, teto de 6 itens), com o token lido de `config` via `safeStorage`.
- **Arquivos:** `src/agent/search/search-provider.ts`, `src/agent/search/apify-shopping.ts`, `apify-shopping.test.ts`, `src/agent/search/fixtures/` (respostas reais gravadas em 2026-10-07)
- **Depende de:** D4, T-01
- **Aceite:**
  - Retorna só título, preço bruto, loja e URL; o preço bruto ("R$ 3.097,70 agora") vira centavos pelo parse de `core/money`.
  - O teto de gasto vai em toda execução; sem token configurado, a UI explica como obter um.
  - Testes usam fixture gravada, sem rede.
  - O "[DEFINIR]" é removido do CLAUDE.md.

### T-18a · Cotação simples sem LLM (pedido do usuário)
- [x] Concluída
- **Objetivo:** o usuário digita o produto; a busca da D4 traz as ofertas; o core filtra as que têm todos os termos (D34) e mostra a média e a loja mais barata. Adianta parte da T-18 e da T-20; a T-19 (LLM) passa a refinar a busca depois.
- **Arquivos:** `src/shared/schemas/cotacao.ts`, `src/core/cotacao/cotacao.ts` + `.test.ts`, `src/agent/search/ofertas.ts` + `.test.ts`, `google-shopping.ts`, `apify-shopping.ts`, `buscar-ofertas.ts` + `.test.ts`, `fixtures/google-shopping-geladeira-frost-free-400-litros.txt`, `src/main/cofre.ts`, `src/main/ipc/cotacao.ts` + `.test.ts`, `src/shared/defaults.ts`, `src/shared/ipc.ts`, `src/main/index.ts`, `src/renderer/features/wishlist/` (`WishlistPage`, `ResultadoCotacao`, `useCotacao`), `src/renderer/features/config/ConfigPage.tsx`
- **Depende de:** D4
- **Aceite:**
  - Cotação real pela tela (conferida em 2026-10-08: "Brastemp BRM54JB" → 52 ofertas, 2 com todos os termos, média R$ 3.590,32, mais barata Amazon R$ 3.137,30).
  - Testes sem rede: texto real do Google e resposta real da Apify gravados em `fixtures/` (sem dados de localização).
  - O token da Apify não aparece em texto no banco nem no repositório.

### T-19 · Agente: desambiguação e especificação
- [ ] Concluída
- **Objetivo:** do texto livre, gerar no máximo 4 perguntas; com as respostas, gerar a especificação e 2–3 termos de busca. Executada pelo subagente `agente-cotacao`. Já existe `agent/etapas/desambiguacao.ts` (T-16, D36); falta o canal IPC e a tela. **A conversa e a contagem de perguntas ficam no main**, não no renderer, para o limite de 4 chamadas continuar garantido pelo código.
- **Arquivos:** `src/agent/prompts/desambiguacao.md`, `src/agent/prompts/especificacao.md`, `src/agent/etapas/desambiguacao.ts`, `src/agent/etapas/especificacao.ts`
- **Depende de:** T-16
- **Aceite:**
  - Um produto já específico ("iPhone 15 128GB") gera 0 perguntas.
  - Saídas reais para "geladeira", "notebook pra programar" e "pneu aro 14" registradas.

### T-20 · Agente: extração e agregação
- [ ] Concluída
- **Objetivo:** o LLM confere as ofertas do Shopping contra a especificação e indica quais valem (por índice, sem reescrever preço); o código remove outliers (IQR), calcula mínimo, mediana e máximo e salva em `cotacoes`.
- **Arquivos:** `src/agent/prompts/extracao.md`, `src/agent/etapas/extracao.ts`, `src/core/cotacao/agregacao.ts` + `.test.ts`, `src/agent/cotar.ts`
- **Depende de:** T-17, T-18, T-19
- **Aceite:**
  - Preço sem fonte é descartado; com menos de 3 preços, a cotação fica marcada como "baixa confiança".
  - A cotação guarda o modelo e os termos usados; D5 fica reavaliada com os mesmos 3 casos.

### T-21 · Cotação na tela e histórico
- [ ] Concluída
- **Objetivo:** fluxo de perguntas → progresso → resultado com as fontes, e histórico de cotações por item (RF-09).
- **Arquivos:** `src/renderer/features/wishlist/CotacaoFlow.tsx`, `ResultadoCotacao.tsx`, `HistoricoCotacoes.tsx`
- **Depende de:** T-20
- **Aceite:**
  - Cotação de ponta a ponta com o Ollama real.
  - Links das fontes abrem no navegador externo; o histórico fica ordenado por data.

### T-22 · Marcar como comprado
- [ ] Concluída
- **Objetivo:** item comprado vira parcelado (à vista = 1×, D7), com o valor pré-preenchido pela mediana.
- **Arquivos:** `src/main/ipc/wishlist.ts`, `src/renderer/features/wishlist/MarcarCompradoDialog.tsx`
- **Depende de:** T-12, T-21
- **Aceite:**
  - A mudança de status e o parcelado são gravados na mesma transação.
  - O item sai da lista ativa e aparece no dashboard e na projeção.

---

## Fase 3 — Inteligência

### T-23 · "Posso comprar?"
- [ ] Concluída
- **Objetivo:** simular a compra (à vista ou em N parcelas) sobre a projeção de 12 meses, sem gravar nada.
- **Arquivos:** `src/core/simulacao/simulacao.ts` + `.test.ts`, `src/renderer/features/wishlist/SimulacaoCompra.tsx`
- **Depende de:** T-13, T-21
- **Aceite:**
  - Mostra o antes e o depois lado a lado e o primeiro mês que ficaria negativo.
  - Reaproveita `core/dashboard/projecao.ts`, sem duplicar a lógica.

### T-24 · CDI e limite de comprometimento
- [ ] Concluída
- **Objetivo:** comparar o valor presente das parcelas (CDI configurável) com o preço à vista, e alertar quando o % da renda em parcelas passar do limite.
- **Arquivos:** `src/core/simulacao/valor-presente.ts` + `.test.ts`, `src/core/limites.ts` + `.test.ts`, `src/renderer/features/config/ConfigPage.tsx`
- **Depende de:** T-23
- **Aceite:**
  - Indica qual opção é mais barata e por quanto; testes cobrem CDI zero e parcelado sem juros.
  - O alerta aparece no dashboard e na simulação acima do limite (teste no limite exato).

### T-25 · Re-cotação e alerta de queda
- [ ] Concluída
- **Objetivo:** re-cotar sob demanda ou ao abrir o app quando a última cotação tiver mais de N dias, reaproveitando a especificação salva.
- **Arquivos:** `src/agent/recotacao.ts`, `src/core/cotacao/queda.ts` + `.test.ts`, `HistoricoCotacoes.tsx`
- **Depende de:** T-21
- **Aceite:**
  - Queda acima de X% gera aviso.
  - Não roda se o Ollama estiver desligado e não usa serviço em segundo plano.

### T-26 · Personalização de cores
- [ ] Concluída
- **Objetivo:** editar os tokens principais e a cor por categoria, salvando em `config` e aplicando em runtime (os acentos e `data-tom` da D33 já existem).
- **Arquivos:** `src/core/tema/paleta.ts` + `.test.ts`, `src/renderer/theme/ThemeProvider.tsx`, `src/renderer/features/config/Tema.tsx`
- **Depende de:** T-24
- **Aceite:**
  - Os tons derivados vêm de uma função pura testada, com validação de contraste AA ao escolher.
  - Existe o botão "restaurar padrão".

### T-27 · Auditoria final
- [ ] Concluída
- **Objetivo:** repetir a T-15 com o app completo.
- **Arquivos:** `PLAN.md`, `electron-builder.yml`
- **Depende de:** T-22, T-25, T-26
- **Aceite:**
  - As metas do SPEC §1.4 são cumpridas.
  - O instalador funciona numa máquina sem Node.

---

## Backlog (fora do SPEC; só com pedido explícito)
- Cartões com fechamento/vencimento (ex-D2)
- Gasto fixo com periodicidade anual provisionada em 1/12 (ex-D3)
- Seed de desenvolvimento (`npm run seed`)
- Backup e restauração do `.db`
- Eval automatizado do agente (`npm run eval:agent`)
- 13º e férias como receitas
- Importar gastos fixos de CSV
