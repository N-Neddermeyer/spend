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
| D5 | Modelo padrão | `qwen3:4b`; reavaliar na T-20 contra `qwen3:8b` | substituída pela D35 (a T-20 mede o `gpt-oss:20b` nos 3 casos) |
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
| D38 | Wishlist (T-17) | Prioridade `alta`/`media`/`baixa`; prazo desejado é um mês (`YYYY-MM`) opcional; `criado_em` em data local. "Comprado" só pelo fluxo de compra (T-22, CLAUDE.md): edição aceita só desejado/desistiu e item comprado não é editável. Lista: desejados primeiro, depois prioridade, prazo mais próximo e nome; filtro por status (padrão: desejados). `especificacao` = `{ consulta }` (preenchida pelo agente na T-19; a edição mantém a gravada); só itens desejados são cotados; cotar um item usa a consulta, senão o nome. Cada cotação com oferta compatível vira linha em `cotacoes` (consulta, fonte, mínimo, média, mediana, máximo, ofertas em `fontes` validadas com zod na leitura, data e hora UTC); excluir o item apaga o histórico (`ON DELETE CASCADE`). Mediana com quantidade par = média dos dois do meio, arredondada (D20). Cotação rápida avulsa (sem salvar) continua na tela; lógica comum em `main/cotador.ts` | aprovada |
| D39 | Conferência e agregação (T-20) | A cotação **do item** passa as ofertas (sem repetidas, até 40, na ordem da busca, com título e loja, sem preço) ao LLM com o prompt `prompts/extracao.md`; ele devolve só os índices que valem (`{"v":[...]}`), e índice fora da lista conta como JSON inválido; "encontradas" passa a ser o número de ofertas conferidas. Se o Ollama falhar (ou não houver chave), vale o filtro por termos (D34) e a tela avisa. A cotação rápida continua só com o filtro por termos. Nos dois casos o core tira os preços fora da curva pela regra de Tukey (fora de Q1 − 1,5·IQR e Q3 + 1,5·IQR, quartis pelas medianas das metades, calculados em dobro para os limites serem exatos em inteiros, só com 4 preços ou mais) e calcula mínimo, média, mediana e máximo. Menos de 3 preços = "baixa confiança". "Fonte" de um preço é a loja: oferta com loja vazia ou em branco é descartada na leitura. A cotação guarda o modelo que conferiu (null no filtro por termos) e a consulta usada (migração 008). O fluxo fica em `src/main/cotador.ts` (existente desde a T-18a), não em `src/agent/cotar.ts` | proposta |
| D40 | Cotação na tela (T-21) | Progresso real: durante o `wishlist:cotar` o main avisa a janela que pediu (`cotacao:progresso`, etapas `buscando`, `conferindo` e `salvando`); o preload repassa só a etapa (`aoProgresso`), e os handlers recebem um contexto opcional com `avisarProgresso`. Links das fontes: `<a target="_blank">` e o `setWindowOpenHandler` abre no navegador do sistema só http(s) (`main/links.ts`), sem janela nova no app. Histórico: canal `wishlist:historico`, do mais recente para o mais antigo. Layout: lista, progresso, histórico e resultado na coluna da esquerda; assistente e cadastros na direita; "histórico" é um link na linha da última cotação. A cotação só entra no histórico se o item ainda é desejado no fim. Uma cotação por vez na tela (item, rápida ou resposta final do assistente), porque a busca usa uma única janela oculta do Google e o resultado é um só | proposta |
| D41 | Marcar como comprado (T-22) | Botão "Comprei" nos itens desejados abre um card na página (sem modal, como D29): à vista ou parcelado (CLAUDE.md); valor sugerido = mediana da última cotação (vazio sem cotação); data = hoje ("data da compra" à vista, "data da 1ª parcela" parcelado). Canal `wishlist:comprar` grava `status = 'comprado'` (só a partir de `desejado`, condição no próprio UPDATE) e cria o parcelado com a descrição do item e `origem_wishlist_id` numa transação (`transacao` injetada nos handlers). Prévia das parcelas extraída para `parcelados/PreviaDasParcelas` e regra de R$ 0,01 por parcela em `parcelasCabemNoValor` (2º uso, D25) e `hoje()` em `app/datas.ts`. Desfazer a compra fica fora: excluir o parcelado não volta o item a desejado | proposta |
| D42 | "Posso comprar?" (T-23) | `core/simulacao/simularCompra` roda a mesma `projecao` (12 meses a partir do mês de hoje) sem e com a compra como mais um parcelado, então à vista = 1× (D7); `DadosFinanceiros.parcelados` passa a aceitar só o cronograma (`DadosDoCronograma`). "Primeiro mês negativo" = sobra < 0, sem contar mês sem tabela de imposto (líquido desconhecido, D31); sobra zero não é negativa; mês sem renda conta (a tela avisa). Com mês sem tabela na janela e nenhum mês negativo, o veredito diz que não dá para saber, em vez de "cabe" (`mesesSemTabela`). Canal `dashboard:simular` no handler do dashboard (só lê). Condições da compra (`condicoesDaCompraSchema`) compartilhadas com o `compraSchema` da T-22. Tela: botão "Posso comprar?" nos desejados abre um card na direita (um por vez com o "Comprei"), com os mesmos campos do Comprei (extraídos em `wishlist/CamposDaCompra`, 2º uso), valor sugerido pela mediana; simula a cada mudança válida, sem botão; mostra o veredito e a tabela mês × sem/com a compra, com o primeiro mês negativo destacado | proposta |
| D43 | CDI e limite (T-24, escolhas do usuário) | Em Configurações (card "Simulação de compras"): CDI anual e "rende % do CDI" (padrão 100%), sem IR, e limite de parcelas em % do **líquido** (gastos fixos fora), todos em pontos-base em `config` (`cdi_anual`, `percentual_do_cdi`, `limite_parcelas`); sem CDI cadastrado não há comparação (a tela pede o CDI) e sem limite (padrão) não há alerta. Valor presente (`core/simulacao/valor-presente.ts`): taxa mensal equivalente (1 + CDI × %)^(1/12) − 1; a 1ª parcela e o preço à vista valem no mês da compra, a k-ésima parcela é descontada por k − 1 meses; fator em float (não é dinheiro) e um só arredondamento no total. Na simulação, só compra parcelada é comparada, com "preço à vista" opcional (vazio = o total, parcelado sem juros). Limite (`core/limites.ts`): passa quando parcelas × 10.000 > limite × líquido (exato em inteiros; no limite exato não passa); mês sem tabela não alerta; sem líquido, qualquer parcela passa. O percentual mostrado é arredondado para cima (acima do limite nunca aparece igual a ele). Alerta no Dashboard para o mês selecionado e, na simulação, o primeiro mês acima do limite sem e com a compra (o texto diz quando já passava sem ela). As três configurações são gravadas numa transação. `liquidoDesconhecido` em `core/dashboard/resumo.ts` (2º uso) | proposta |
| D44 | Re-cotação e queda (T-25, escolhas do usuário) | Nada roda sozinho: ao abrir o app o Dashboard mostra o card "Wishlist" (cotações defasadas e quedas) e a Wishlist mostra "N itens com cotação defasada" com o botão **Re-cotar agora**. Defasada = item desejado cuja última cotação tem **20 dias** ou mais (dias inteiros desde `consultado_em`); queda = mediana da última cotação **mais de 10%** abaixo da mediana da cotação anterior do mesmo item, só se as duas usaram a mesma busca (refinar o item muda o produto; o histórico mostra "busca diferente da anterior") (conta exata em inteiros, no limiar exato não alerta; percentual mostrado arredondado para cima). Os dois em `config` (`dias_para_recotar`, `queda_minima` em pontos-base), editáveis no card "Re-cotação" de Configurações. Canal `wishlist:recotar`: confere o Ollama antes (`verificar`, até 10 s) e devolve `sem-ollama` sem buscar nada; senão re-cota os defasados um por vez (uma janela oculta do Google), na ordem da lista, pelo mesmo caminho do "Cotar" (especificação salva, conferência pelo LLM); erro de um item (sem ofertas, item mudou) fica no resultado e o próximo segue. `wishlist:listar` passa a trazer `defasada` e `queda` (calculados no main, só para desejados); o histórico mostra a variação da mediana contra a cotação anterior. Botão "Cotar" vira "Re-cotar" em item com cotação. Linha do item na Wishlist: texto em cima e ações embaixo (6 botões espremiam o texto) e grade com `minmax(0, …)` (sem rolagem horizontal) | proposta |
| D45 | Temas e gráficos editáveis (T-26, pedido do usuário) | Substitui o plano de editar todos os tokens. **Temas:** Padrão (`:root`, o original), Claro (brancos, cinzas claros e verde quase branco; acentos escurecidos para ≥ 4,5:1 sobre o card branco e texto do botão branco) e Escuro (cinzas neutros #121212/#1e1e1e; acentos do Padrão), todos em tokens.css como `[data-tema='…']` sem `:root` (as miniaturas do card "Tema" aplicam o tema só nelas). Escolha em Configurações, gravada em `config.tema` e aplicada no `<html>` antes do 1º desenho; `--esquema-de-cor` deixa os controles nativos claros no Claro. **Gráficos:** engrenagem no canto (ação do `Card`), visível com mouse em cima, clique ou foco; painel embaixo do gráfico com uma cor por nó do mês (a ligação segue o nó de destino, como antes) ou por barra (sobra e déficit), gravada ao fechar o seletor, e "Restaurar cores"; contraste abaixo de 3:1 sobre o card só avisa. Nós do Sankey arrastáveis, limitados à área de desenho (`core/dashboard/posicao-sankey.ts`), com o deslocamento gravado em fração da área (vale em qualquer tamanho de janela) e "Restaurar layout". Tudo em `config.personalizacao_dashboard` (`coresSankey`, `posicoesSankey`, `coresProjecao`); cor ausente = acento do tema, então trocar de tema muda só o que não foi escolhido | proposta |
| D46 | Ofertas da busca no Google Shopping (bugfix pedido pelo usuário em 2026-10-22) | Substitui a leitura do texto da página (D4), que pegava a seção "Produtos Patrocinados" e dava a toda oferta o link da busca. **Sem patrocinados:** só os cards orgânicos visíveis (`[data-pv][jsaction]` fora dos cards de anúncio `data-dtld`). **Quais abrir:** a grade mistura carrosséis (ex.: "Opções em alta", produtos vistos antes na sessão); espera a quantidade de cards parar de crescer e abre os 12 com mais termos da busca no título (`termosEmComum`), sem repetidos, empate pela ordem da página. **Ofertas:** cada card clicado abre o painel com as lojas; cada loja vira uma oferta (loja, preço, título da loja), cerca de 12 s de cliques. **Link direto:** o `/goto` do Google do painel é resolvido pelo 302 (sem abrir a página) até a página do produto na loja; sem destino https fora do Google, a oferta fica sem link. A Apify só traz link do Google Shopping, então as ofertas dela ficam sem link. **Mercado Livre:** no máximo 3 ofertas consideradas (pelo nome da loja ou pelo domínio), as primeiras na ordem da busca. O corte fica no core (`resumirAceitas`), depois do filtro por termos ou da conferência do assistente, para as que não batem com a busca não ocuparem a vaga | proposta |
| D47 | Ramos do Sankey (pedido do usuário em 2026-10-23) | Gastos fixos e Parcelas abrem numa 4ª coluna, um nó por gasto fixo ativo e por parcelado com parcela no mês (valor do mês, quitação inclusive), pelo nome e do maior para o menor (empate pelo nome). Até 6 ramos por grupo: com mais itens, os 5 maiores e "Outros gastos fixos"/"Outras parcelas". Id do ramo `gastosFixos:<id>`/`parcelas:<id>`/`…:outros` (`idItemDoFluxoSchema`), então cor e posição de cada ramo também ficam na personalização; sem cor própria o ramo segue a do grupo ("como Gastos fixos" no painel). Só ramifica se a soma dos itens fecha com o total do grupo. Sankey com `align="left"` (Impostos e Sobra ficam na sua coluna), rótulo do ramo encurtado em 20 caracteres (o nome inteiro na dica), "% do líquido" também nos ramos e altura do gráfico cresce 48 px por ramo acima de `--altura-grafico`. Posições arrastadas antes continuam valendo; "Restaurar layout" volta ao automático | proposta |
| D48 | Versão mobile (pedido do usuário em 2026-11-30) | App **só Android**, feito com **Capacitor** sobre o mesmo React do desktop (core, schemas, handlers, repositórios e telas reaproveitados). Banco **independente** no celular: sem sincronização com o PC e sem nuvem, então nenhum dado financeiro sai do aparelho. Escopo: Dashboard e projeção, cadastros (renda, gastos fixos, parcelados), Wishlist com "Comprei" e "Posso comprar?", e Configurações. **Fora do celular:** agente, cotação (a busca usa a janela oculta do Electron), re-cotação e as chaves do Ollama e da Apify. Os botões desses recursos não aparecem no celular. Tira "versão mobile" do "fora do escopo" do CLAUDE.md | proposta |
| D49 | Banco no celular (T-29) | Adaptador com a mesma parte da API do `better-sqlite3` que os repositórios usam (`prepare().get/all/run`, `transaction`, `exec`, `pragma`) sobre o **sql.js** (SQLite em WebAssembly, síncrono como o `better-sqlite3`), para os repositórios e as migrações não mudarem. O arquivo do banco fica na pasta do app (`@capacitor/filesystem`) e é regravado depois de cada transação de escrita (grava num temporário e depois renomeia). Alternativa descartada: plugin SQLite nativo assíncrono, que obrigaria a reescrever todos os repositórios com `await`. **Dependências novas a aprovar na T-28:** `@capacitor/core`, `@capacitor/filesystem` e `sql.js` (produção) e `@capacitor/cli` e `@capacitor/android` (dev). São 10 de produção, no limite exato do SPEC §1.4 | proposta |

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
- [x] Concluída
- **Objetivo:** criar o CRUD da wishlist (prioridade, prazo, status) e a tabela `cotacoes`.
- **Arquivos:** `src/shared/schemas/wishlist.ts`, `migrations/007_wishlist_cotacoes.sql`, `src/main/db/repositories/wishlist.ts` + `.test.ts`, `src/main/ipc/wishlist.ts` + `.test.ts`, `src/main/cotador.ts`, `src/core/cotacao/cotacao.ts` (mediana e máximo), `src/renderer/features/wishlist/` (`WishlistPage`, `ItemWishlistForm`, `CotacaoRapida`, `useWishlist`, `rotulos`, `textos`)
- **Depende de:** T-08
- **Aceite:**
  - Funciona com o Ollama desligado; é possível filtrar por status.
  - `especificacao` e `fontes` são validados com zod na leitura.

### T-18 · Provider de busca
- [x] Concluída
- **Objetivo:** criar a interface `SearchProvider` e a implementação da D4 (Google Shopping via Apify, teto de 6 itens), com o token lido de `config` via `safeStorage`.
- **Arquivos:** `src/agent/search/search-provider.ts` (contrato `SearchProvider`, `ErroDeBusca`), `google-shopping.ts` (`googleShopping`), `apify-shopping.ts` (`criarApifyShopping`), `buscar-ofertas.ts` (principal + reserva) + `.test.ts`, `ofertas.ts` + `.test.ts`, `src/agent/search/fixtures/` (respostas reais gravadas em 2026-10-07 e 2026-10-08). A maior parte veio da T-18a; aqui só a formalização do contrato.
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
  - Testes sem rede: texto real do Google e resposta real da Apify gravados em `fixtures/` (sem dados de localização). O texto do Google saiu na T-18b (D46): a busca passou a ler os painéis.
  - O token da Apify não aparece em texto no banco nem no repositório.

### T-18b · Busca sem patrocinados e com link da loja (bugfix pedido pelo usuário)
- [x] Concluída
- **Objetivo:** a cotação não usa a seção "Produtos Patrocinados", considera no máximo 3 ofertas do Mercado Livre e o link de cada oferta considerada abre a página do produto na loja, não o Google Shopping (D46).
- **Arquivos:** `src/agent/search/google-shopping.ts`, `ofertas.ts` + `.test.ts`, `links-diretos.ts` + `.test.ts`, `fixtures/google-shopping-paineis-geladeira-brastemp-375.json` (substitui o `.txt` da D4), `src/core/cotacao/cotacao.ts` + `.test.ts` (`termosEmComum`, `limitarMercadoLivre`)
- **Depende de:** T-18, T-18a
- **Aceite:**
  - Testes sem rede com cards e painéis reais gravados em 2026-10-22 (sem cidade, distância nem os tokens do `/goto`).
  - Pelo app em 2026-10-22 (`cotacao:pesquisar` "geladeira brastemp frost free 375 litros", sessão real da busca): a primeira versão abria os 12 primeiros cards, que eram de um carrossel de French Door 559 L (0 aceitas). Com a ordenação e a espera da grade, os cards abertos foram os da grade da busca, em 22–26 s: 15–17 ofertas, 9–10 com todos os termos, nenhuma patrocinada, todos os links de loja (casasbahia.com.br, leroymerlin.com.br, amazon.com.br, americanas.com.br, efacil.com.br, kwara.com.br…). Numa rodada com 5 ofertas do Mercado Livre nos painéis, ficaram 3.
  - Não foi possível conferir pelo teste automático se as páginas das lojas abrem: as lojas barram janelas automatizadas (403/ERR_FAILED). Os links são o destino do redirecionamento do próprio Google.

### T-19 · Agente: desambiguação e especificação
- [x] Concluída
- **Objetivo:** conversa com o assistente para refinar um item da wishlist: até 3 perguntas, uma por vez, com o prompt do usuário (D36); a busca final vira a `especificacao` do item e a cotação roda com ela. A conversa e a contagem de perguntas ficam no main. Etapas 1 e 2 do CLAUDE.md juntas: a resposta final já é a consulta (sem `especificacao.md` separado).
- **Arquivos:** `src/agent/conversas.ts` + `.test.ts` (subagente `agente-cotacao`), `src/agent/etapas/desambiguacao.ts` (schema plano também na chamada final), `src/main/ipc/conversa.ts` + `.test.ts`, `src/main/db/repositories/wishlist.ts` (`definirEspecificacao`), `src/shared/schemas/agente.ts`, `src/shared/ipc.ts` (`agente:iniciar`, `agente:responder`), `src/main/index.ts`, `src/renderer/features/wishlist/` (`useAssistente`, `AssistenteCotacao`, botão "Refinar" na `WishlistPage`)
- **Depende de:** T-16, T-17
- **Aceite:**
  - Um produto já específico ("iPhone 15 128GB") gera 0 perguntas: atendido na maioria das rodadas; às vezes o modelo pergunta a cor (o prompt pede "color if relevant").
  - Saídas reais com `gpt-oss:20b` (2026-10-14, 1–7 s por passo):

    | Produto | Respostas dadas | Perguntas | Consulta final |
    |---|---|---|---|
    | iPhone 15 128GB | — | 0 (numa rodada: cor) | Apple iPhone 15 128GB |
    | geladeira | Brastemp / 400 litros / 220V | 2 ou 3 (marca, modelo, voltagem) | geladeira Brastemp 400 litros 220V |
    | notebook pra programar | Lenovo / 16GB RAM / tanto faz | 3 (marca, RAM ou tela, processador ou tela) | Notebook Lenovo 16GB RAM |
    | pneu aro 14 | tanto faz / 175/70 / tanto faz | 1 ou 2 | pneu aro 14 175/70 (ou só "pneu aro 14") |
  - Com 3 perguntas feitas, a 4ª chamada sai a consulta (1,6 s). Antes, com `const` no `format`, levava 19–43 s e deu HTTP 500 duas vezes.
  - Erro do Ollama no meio da conversa não perde nem duplica a resposta (nem na tela, onde o campo só é limpo se deu certo); resposta dupla ao mesmo tempo é recusada; cancelar descarta respostas atrasadas; a busca só é gravada se o item continua desejado.
  - Fluxo completo pela tela em 2026-10-14 (app real, via DevTools): geladeira → Brastemp / 400 litros / 220V → busca `geladeira Brastemp 400 litros 220V` → cotação salva (média R$ 3.696,07, a partir de R$ 3.632,22 no Pontofrio).
  - Prompt ajustado a pedido do usuário (v3, 2026-10-14, subagente `agente-cotacao`, 9 rodadas reais por caso): ordem marca → spec principal → voltagem (só eletrodomésticos), não pergunta modelo nem cor, aproveita resposta fora de ordem. Antes × depois: perguntas repetidas e cor em produto específico zeradas; consulta com todas as specs informadas subiu (ex.: geladeira 0/3 → 6/9, notebook 2/3 → 9/9); erros 5/24 → 1/72. Piorou: pneu aro 14 só pede a medida (175/70) em 2/9 rodadas (antes 3/3); voltagem às vezes fica de fora.
### T-20 · Agente: extração e agregação
- [x] Concluída
- **Objetivo:** o LLM confere as ofertas do Shopping contra a especificação e indica quais valem (por índice, sem reescrever preço); o código remove outliers (IQR), calcula mínimo, mediana e máximo e salva em `cotacoes`.
- **Arquivos:** `src/agent/prompts/extracao.md`, `src/agent/etapas/extracao.ts` + `.test.ts`, `src/core/cotacao/agregacao.ts` + `.test.ts`, `src/core/cotacao/cotacao.ts`, `src/main/cotador.ts` + `.test.ts` (no lugar de `src/agent/cotar.ts`, D39), `src/main/db/migrations/008_cotacoes_modelo_confianca.sql`, `src/main/db/repositories/wishlist.ts`, `src/main/ipc/wishlist.ts`, `src/shared/schemas/cotacao.ts`, `src/shared/schemas/wishlist.ts`, `src/main/index.ts`, `src/renderer/features/wishlist/` (`ResultadoCotacao`, `WishlistPage`, `textos`)
- **Depende de:** T-17, T-18, T-19
- **Aceite:**
  - Preço sem fonte é descartado; com menos de 3 preços, a cotação fica marcada como "baixa confiança".
  - A cotação guarda o modelo e os termos usados; D5 fica reavaliada com os mesmos 3 casos.
  - Prompt medido com o `gpt-oss:20b` real (2026-10-14, subagente `agente-cotacao`, 5 rodadas por caso e versão, ~170 chamadas): "geladeira frost free 400 litros" (40 ofertas do Google), "geladeira Brastemp BRM54JB" (Apify, 5 e 40 ofertas) e "iPhone 15 128GB" (40 ofertas do Google, com usados, kits e outras capacidades). Versão gravada (v3, lista sem preço): precisão 100% nos 4; recall 100% em três e 70% no BRM54JB de 5 ofertas (às vezes recusa uma oferta sem o código no título). Mediana de 9–18 s por chamada; 0 JSON inválido; 1 timeout de 60 s (só com preço na lista). O prompt inicial recusava o modelo com sufixo (BRM54JB × BRM54JBBNA: recall 0–20%). Com o preço na lista o modelo deslocou índices e aceitou 256GB, então a lista vai sem preço. Isso cobre a reavaliação da D5.

### T-21 · Cotação na tela e histórico
- [x] Concluída
- **Objetivo:** fluxo de perguntas → progresso → resultado com as fontes, e histórico de cotações por item (RF-09).
- **Arquivos:** `src/renderer/features/wishlist/` (`CotacaoFlow.tsx`, `ResultadoCotacao.tsx`, `HistoricoCotacoes.tsx`, `ListaDeOfertas.tsx`, `fluxo.ts` + `.test.ts`, `useCotacaoDoItem.ts`, `useAssistente.ts`, `WishlistPage.tsx` + `.module.css`), `src/shared/progresso.ts`, `src/shared/ipc.ts`, `src/preload/index.ts`, `src/renderer/app/api.ts`, `src/main/ipc/index.ts` + `.test.ts`, `src/main/ipc/wishlist.ts` + `.test.ts`, `src/main/cotador.ts`, `src/main/links.ts` + `.test.ts`, `src/main/index.ts`
- **Depende de:** T-20
- **Aceite:**
  - Cotação de ponta a ponta com o Ollama real.
  - Links das fontes abrem no navegador externo; o histórico fica ordenado por data.
  - Ponta a ponta pela tela em 2026-10-16 (app real, Ollama real, via DevTools): Refinar → Brastemp / 400 litros / 220V → passos "buscando" (4–6 s) → "assistente confere" (11–13 s) → cotação salva (9 ofertas conferidas, média R$ 3.575,24) com 9 links; clicar no link não navega o app nem abre janela nele, e `file:` é recusado; segunda cotação aparece no topo do histórico.

### T-22 · Marcar como comprado
- [x] Concluída
- **Objetivo:** item comprado vira parcelado (à vista = 1×, D7), com o valor pré-preenchido pela mediana.
- **Arquivos:** `src/main/ipc/wishlist.ts` + `.test.ts`, `src/main/db/repositories/wishlist.ts`, `src/main/index.ts`, `src/shared/ipc.ts`, `src/shared/schemas/wishlist.ts`, `src/renderer/features/wishlist/` (`MarcarCompradoDialog.tsx`, `WishlistPage.tsx`, `useWishlist.ts`), `src/renderer/features/parcelados/` (`PreviaDasParcelas.tsx`, `ParceladoForm.tsx`), `src/renderer/app/datas.ts`
- **Depende de:** T-12, T-21
- **Aceite:**
  - A mudança de status e o parcelado são gravados na mesma transação.
  - O item sai da lista ativa e aparece no dashboard e na projeção.
  - Pela tela em 2026-10-19 (app real, via DevTools): cotação real (mediana R$ 9.111,10) → Comprei → valor sugerido 9.111,10 → Parcelado 10× (prévia "10× de R$ 911,11") → parcelado gravado com a origem, item fora dos desejados; à vista num item sem cotação (valor vazio, digitado R$ 1.234,56) → 1× na data de hoje; dashboard do mês +R$ 2.145,67 e projeção +R$ 911,11 por 9 meses; dados de teste apagados.

---

## Fase 3 — Inteligência

### T-23 · "Posso comprar?"
- [x] Concluída
- **Objetivo:** simular a compra (à vista ou em N parcelas) sobre a projeção de 12 meses, sem gravar nada.
- **Arquivos:** `src/core/simulacao/simulacao.ts` + `.test.ts`, `src/core/dashboard/resumo.ts`, `src/core/parcelados/parcelados.ts`, `src/shared/schemas/simulacao.ts`, `src/shared/schemas/wishlist.ts`, `src/shared/ipc.ts`, `src/main/ipc/dashboard.ts` + `.test.ts`, `src/renderer/features/wishlist/` (`SimulacaoCompra.tsx`, `CamposDaCompra.tsx`, `MarcarCompradoDialog.tsx`, `WishlistPage.tsx` + `.module.css`)
- **Depende de:** T-13, T-21
- **Aceite:**
  - Mostra o antes e o depois lado a lado e o primeiro mês que ficaria negativo.
  - Reaproveita `core/dashboard/projecao.ts`, sem duplicar a lógica.
  - Pela tela em 2026-10-19 (app real, via DevTools): item de teste sem cotação → Posso comprar? → à vista R$ 1.000,00 hoje: "Cabe", só out/26 cai de R$ 1.407,31 para R$ 407,31; parcelado 5× de R$ 2.000,00 a partir de 05/12/2026: "Não cabe: … dezembro de 2026", dez/26–abr/27 em −R$ 342,69 (destaque em dez/26) e mai/27 volta ao normal; parcelados e sobra inalterados depois; item de teste apagado.

### T-24 · CDI e limite de comprometimento
- [x] Concluída
- **Objetivo:** comparar o valor presente das parcelas (CDI configurável) com o preço à vista, e alertar quando o % da renda em parcelas passar do limite.
- **Arquivos:** `src/core/simulacao/valor-presente.ts` + `.test.ts`, `src/core/limites.ts` + `.test.ts`, `src/core/percentual.ts` + `.test.ts`, `src/core/simulacao/simulacao.ts` + `.test.ts`, `src/core/dashboard/resumo.ts`, `src/shared/schemas/simulacao.ts`, `src/shared/schemas/dashboard.ts`, `src/shared/defaults.ts`, `src/shared/ipc.ts`, `src/main/ipc/dashboard.ts` + `.test.ts`, `src/renderer/features/config/` (`ConfigPage.tsx`, `CartaoFinancas.tsx`), `src/renderer/features/dashboard/DashboardPage.tsx`, `src/renderer/features/wishlist/SimulacaoCompra.tsx`
- **Depende de:** T-23
- **Aceite:**
  - Indica qual opção é mais barata e por quanto; testes cobrem CDI zero e parcelado sem juros.
  - O alerta aparece no dashboard e na simulação acima do limite (teste no limite exato).
  - Pela tela em 2026-10-19 (app real, via DevTools): Configurações com CDI 12%, 100% do CDI e limite de 2% → Dashboard de out/26 alerta "15,66% do líquido, acima do limite de 2%" (R$ 360,00 ÷ R$ 2.299,31); Posso comprar? com limite de 20%: 3× de R$ 1.000,00 sem preço à vista → "Parcelado sai mais barato em R$ 28,11" (valor presente R$ 2.971,89), com preço à vista de R$ 2.900,00 → "À vista sai mais barato em R$ 71,89", e o aviso de limite em outubro de 2026; preço à vista inválido mostra o erro no campo; config restaurada ao padrão e item de teste apagado.

### T-25 · Re-cotação e alerta de queda
- [x] Concluída
- **Objetivo:** re-cotar sob demanda ou ao abrir o app quando a última cotação tiver mais de N dias, reaproveitando a especificação salva.
- **Arquivos:** `src/agent/recotacao.ts`, `src/core/cotacao/queda.ts` + `.test.ts`, `HistoricoCotacoes.tsx`; também `main/ipc/wishlist.ts` (+ teste), `db/repositories/wishlist.ts` (`cotacoesAnteriores`), `shared/schemas/wishlist.ts`, `shared/defaults.ts`, `shared/ipc.ts`, `wishlist/RecotacaoDefasados.tsx`, `wishlist/useRecotacao.ts`, `wishlist/textos.ts`, `WishlistPage.tsx` (+ CSS), `dashboard/AvisosDaWishlist.tsx`, `config/CartaoCotacoes.tsx`
- **Depende de:** T-21
- **Aceite:**
  - Queda acima de X% gera aviso.
  - Não roda se o Ollama estiver desligado e não usa serviço em segundo plano.
  - Pela tela em 2026-10-20 (app real, via DevTools, com item de teste e cotações de 20/09 e 25/09 gravadas direto no banco): o Dashboard mostrou o card "Wishlist" com "Preço de “Teste T-25 geladeira” caiu 15% (mediana de R$ 1.000,00 para R$ 850,00)" e o aviso de cotação defasada; a Wishlist mostrou o aviso com "Re-cotar agora", a queda em destaque e "(defasada)" na linha do item, e o histórico mostrou "15% abaixo da anterior". "Re-cotar agora" usou a busca salva ("geladeira brastemp brm54jb"), o gpt-oss conferiu 2 ofertas, gravou a mediana de R$ 3.604,50 (o histórico mostrou "324,06% acima da anterior") e o aviso de defasada sumiu; o item real (cotado no mesmo dia) não foi re-cotado. Com a URL do Ollama apontando para uma porta fechada: "Nada foi re-cotado: o assistente não respondeu (…)" e nenhuma cotação gravada. Configurações: 0 dia recusado com mensagem; 7 dias e 7,5% gravados. Item de teste, URL e configurações removidos do banco depois.

### T-26 · Temas e cores dos gráficos do Dashboard
- [x] Concluída
- **Objetivo (revisto a pedido do usuário em 2026-10-20):** em vez de editar todos os tokens, três temas prontos (Padrão, Claro e Escuro) e edição só dos gráficos do Dashboard: cores dos nós do Sankey (com os nós arrastáveis) e das barras da "Sobra projetada (12 meses)".
- **Arquivos:** `src/renderer/theme/tokens.css` (temas) + `temas.test.ts`, `src/renderer/theme/tema.ts`, `src/core/tema/contraste.ts` + `.test.ts`, `src/core/dashboard/posicao-sankey.ts` + `.test.ts`, `shared/schemas/tema.ts`, `shared/schemas/dashboard.ts` (`personalizacaoDashboardSchema`), `shared/schemas/comum.ts` (`corSchema`), `shared/defaults.ts`, `shared/ipc.ts`, `main/ipc/tema.ts` + teste, `main/ipc/dashboard.ts` + teste, `main/index.ts`, `renderer/main.tsx`, `ui/Card.tsx` (+ CSS, ação no canto), `ui/CampoCor.tsx` (+ CSS), `ui/Input.module.css`, `config/CartaoTema.tsx` (+ CSS), `ConfigPage.tsx`, `dashboard/FluxoSankey.tsx`, `ProjecaoChart.tsx`, `CartaoEditavel.tsx`, `PainelDeCores.tsx`, `usePersonalizacao.ts`, `cores.ts`, `DashboardPage.tsx` (+ CSS), `vitest.config.ts`
- **Depende de:** T-24
- **Aceite:**
  - Os três temas passam no contraste AA (teste lê tokens.css e confere os pares de texto em cada um).
  - O Sankey e a projeção têm engrenagem no canto (com o mouse em cima, ao clicar no gráfico ou com o foco); o painel lista os nós do mês, inclusive os que aparecem depois (ex.: Déficit), e tem "Restaurar cores" (e "Restaurar layout" no Sankey).
  - Os nós do Sankey são arrastados só dentro da área do gráfico, e as posições ficam salvas.
  - Pela tela em 2026-10-20 (app real, via DevTools): clicar no Sankey mostrou a engrenagem; o painel listou os 6 nós "(do tema)"; #2a3a3c em Gastos fixos avisou "1,0:1 sobre o card (mínimo 3,0:1)" sem gravar; #ff8800 gravou ao fechar o seletor e pintou o nó e a ligação; arrastar Sobra 120 px × 40 px moveu o nó e as ligações e gravou { dx −0,181, dy −0,1613 }; barra de sobra #3b82f6 na projeção. Configurações → Tema Claro e Escuro mudaram o app inteiro (miniaturas certas nos três). Fechar e reabrir o app manteve o tema Escuro, a cor, a posição e a barra. "Restaurar layout", "Restaurar cores" e o tema Padrão voltaram tudo; as linhas `tema` e `personalizacao_dashboard` foram removidas do banco depois. (`location.reload()` não recarrega a janela: o main bloqueia navegação.)

### T-26b · Sankey com gastos fixos e parcelas item a item (pedido do usuário)
- [x] Concluída
- **Objetivo:** no Sankey do Dashboard, Gastos fixos e Parcelas ramificam em cada gasto e cada parcelado do mês (D47).
- **Arquivos:** `src/core/dashboard/fluxo.ts` (`itensDoMes`, ramos em `fluxoDoMes`) + `dashboard.test.ts`, `shared/schemas/dashboard.ts` (`idBaseDoFluxoSchema`, `idItemDoFluxoSchema`), `main/ipc/dashboard.ts` + teste, `dashboard/cores.ts` (`grupoDoNo`, `tokenDoNo`), `FluxoSankey.tsx`, `PainelDeCores.tsx`, `DashboardPage.tsx`
- **Depende de:** T-26
- **Aceite:**
  - Cada nó conserva (entra = sai), inclusive com déficit, sem renda e com quitação no mês; acima de 6 itens o resto vira "Outros".
  - Pela tela em 2026-10-23 (build atual, cópia do banco do usuário sem as posições salvas): outubro/2026 mostrou Gastos fixos → mensalidade R$ 532,00 e conta de agua R$ 200,00, e Parcelas → viagem brasilia R$ 317,00, notebook, notebook pendente (R$ 250,00 cada) e claude R$ 110,00, na 4ª coluna; o painel da engrenagem listou os ramos "(como Gastos fixos)"/"(como Parcelas)". A cópia foi apagada depois.

### T-27 · Auditoria final
- [ ] Concluída
- **Objetivo:** repetir a T-15 com o app completo.
- **Arquivos:** `PLAN.md` (`electron-builder.yml` conferido, sem mudança)
- **Depende de:** T-22, T-25, T-26
- **Aceite:**
  - As metas do SPEC §1.4 são cumpridas.
  - O instalador funciona numa máquina sem Node.
- **Medição (2026-10-21, build de produção empacotado, `dist/win-unpacked/SPEND.exe`, mesmo método da T-15, exceto onde indicado):**

  | Métrica | Meta | Medido | T-15 | Como |
  |---|---|---|---|---|
  | JS do renderer (gzip) | ≤ 350 KB | 308,5 KiB (315.941 B) — inicial 162,6 + Sankey lazy 120,1 + telas 25,9 KiB (Wishlist 12,4) | 246,5 KiB | `gzip -9` de cada `out/renderer/assets/*.js` |
  | Abertura a frio até o dashboard | ≤ 2 s | 0,66 s na 1ª execução; 0,42–0,47 s nas 4 seguintes | 0,70 s | do `Start-Process` até a janela visível (`MainWindowHandle`, mostrada no `ready-to-show`). Banco real com dados; os dados do dashboard chegam pelo IPC logo depois. Arquivos no cache do sistema logo após o build |
  | RAM em repouso | ≤ 200 MB | 157 MB | 115 MB | soma do *working set* privado dos 4 processos, 20 s após abrir (bruto: 411 MB) |
  | Dependências de produção | ≤ 10 | 7 (as mesmas da T-15) | 7 | `dependencies` do `package.json`, conferido com `npm ls --omit=dev --depth=0` |

  Nenhuma meta estourou. Instalador NSIS: 97 MB; `app.asar`: 62 MB. O bundle inicial cresceu 43,5 KiB desde a T-15, quase todo antes da T-26 (build do bbb32d8: 155,2 KiB); o zod (validação dos formulários) já ia no bundle inicial. A margem de JS é de 34.059 B (~33 KiB, lendo a meta como 350.000 B): a próxima feature grande no renderer deve ir para um chunk `lazy`. Regras do §1.4 conferidas: nenhuma lib proibida, nenhum `createContext`, telas fora do dashboard e o Sankey com `React.lazy`. Typecheck, lint e 458 testes OK.
- **Sem Node (2026-10-21):** o `SPEND.exe` empacotado, aberto com `PATH` só com `C:\Windows` (sem `node` acessível), abriu o dashboard com os dados do banco real (better-sqlite3 do `app.asar.unpacked`) e o Sankey. Falta instalar o `SPEND Setup 0.1.0.exe` numa máquina limpa, sem Node e sem o projeto, para fechar o aceite. O instalador não tem certificado de assinatura configurado: o SmartScreen deve avisar "Editor desconhecido" (Mais informações → Executar assim mesmo), o que não é falha.

---

## Fase 4 — Mobile (Android)

Decisões D48 e D49. Depois de cada task, o app do desktop continua funcionando igual (`npm run build` e `npm test` passam).

### T-28 · Base do app Android
- [~] Concluída
- **Objetivo:** gerar com Capacitor um APK de debug que abre o React do SPEND no emulador e num celular, sem mexer no app do desktop.
- **Arquivos:** `capacitor.config.ts`, `android/` (gerado pelo `cap add android`; `AndroidManifest.xml` e `res/xml/sem_backup.xml` ajustados), `electron-builder.yml`, `src/mobile/` (`index.html`, `main.ts`, `instalar-api.ts`), `vite.mobile.config.ts`, `scripts/android.mjs` (Gradle com o JDK do projeto), `package.json` (`mobile:build`, `mobile:apk`), `tsconfig.web.json`, `tsconfig.node.json`, `eslint.config.mjs`, `.gitignore` (`.tools/`), `.gitattributes` (`*.bat` em CRLF), `CLAUDE.md`, `SPEC.md`, `PLAN.md`
- **Depende de:** D48, D49 aprovadas; dependências aprovadas pelo usuário (2026-11-30)
- **Aceite:**
  - JDK 21 instalado (a máquina tem o 19) e versão do Capacitor fixada, compatível com o Node 20 (D8).
  - APK de debug abre a tela inicial no emulador e num celular Android real.
  - O build do Electron e os testes continuam passando.
- **Feito em 2026-11-30:**
  - Capacitor **7.6.10** (o 8 exige Node 22 e o 9 exige Node 24), `@capacitor/filesystem` 7.1.9, `sql.js` 1.16.0 e `@types/sql.js` 1.16.1 (dev). 10 dependências de produção.
  - JDK 21 (Temurin 21.0.13.1, sha256 conferido) em `.tools/jdk-21`, a pedido do usuário só nesta pasta: o `scripts/android.mjs` passa `JAVA_HOME` só para o Gradle; o Java global (19) não mudou.
  - No celular, o `window.api` responde a todo canal com "Ainda não disponível no celular" até a T-29.
  - APK de debug (4,7 MB) instalado no emulador Pixel 7 (Android 17): o React abre com o menu e o Dashboard mostrando esse erro. Layout de desktop espremido (fica para a T-31) e o campo de mês com o nome em inglês, que segue o idioma do emulador.
  - Typecheck, lint, 482 testes e `electron-vite build` passam.
  - Revisão: `allowBackup="false"` e regras de extração vazias (o Auto Backup mandaria o banco para o Google Drive), sem a permissão `INTERNET`, `out/mobile`, `sql.js` e `@capacitor` fora do instalador do desktop, e `mobile` como camada no ESLint e no SPEC §3. Testes de exemplo do template removidos.
  - **Falta:** abrir o APK num celular Android real.

### T-29 · Banco no celular
- [ ] Concluída
- **Objetivo:** usar os mesmos repositórios e migrações no celular, sobre o sql.js com o banco gravado em arquivo (D49).
- **Arquivos:** `src/main/db/connection.ts` (tipo `Banco` vira a interface mínima usada pelos repositórios), `src/mobile/db/` (adaptador do sql.js e gravação do arquivo) + testes
- **Depende de:** T-28
- **Aceite:**
  - Os testes dos repositórios rodam com os dois bancos (`better-sqlite3` e adaptador) e passam.
  - `ehErroSqlite` reconhece as violações de UNIQUE e FK também no sql.js.
  - CSP do `src/mobile/index.html` com `'wasm-unsafe-eval'` (o WebView bloqueia o `.wasm` sem isso) e a ponte do Capacitor carregando com ela no celular real (revisão da T-28).
  - No celular, os dados continuam lá depois de fechar o app à força e reabrir.

### T-30 · Telas no celular
- [ ] Concluída
- **Objetivo:** o `window.api` do celular chama o despachante no próprio app, com os handlers do escopo da D48; a tela esconde o que não existe no celular.
- **Arquivos:** `src/mobile/api.ts`, `src/main/ipc/index.ts` (despachante aceita só parte dos canais), `src/shared/ipc.ts` (plataforma), `src/renderer/` (esconder Refinar, Cotar, Re-cotar, cotação rápida, assistente e os cards do Ollama e da Apify), regra do ESLint impedindo o renderer de importar `db/`
- **Depende de:** T-29
- **Aceite:**
  - Dashboard, Renda, Gastos fixos, Parcelados, Wishlist (Comprei e Posso comprar?) e Configurações funcionam no emulador.
  - Nenhuma chamada de rede sai do app (conferido no DevTools do WebView).
  - Canal fora do escopo responde com erro, sem quebrar.

### T-31 · Layout para celular
- [ ] Concluída
- **Objetivo:** telas usáveis em tela de celular: menu lateral recolhido, uma coluna, gráficos legíveis e botão voltar do Android.
- **Menu (pedido do usuário em 2026-11-30):** em tela estreita, só um ícone de menu no canto superior esquerdo. Tocar nele abre a barra lateral por cima da tela, cobrindo o conteúdo, e tocar de novo a fecha. Escolher uma tela também fecha o menu.
- **Arquivos:** `src/renderer/App.tsx` + `.module.css`, `ui/` e CSS das telas (media queries por largura, sem detectar plataforma), `src/mobile/` (botão voltar)
- **Depende de:** T-30
- **Aceite:**
  - Todas as telas em 360×800 e 412×915 sem rolagem horizontal da página; alvos de toque com ≥ 44 px.
  - Sankey e projeção legíveis em 360 px.
  - Menu: o ícone abre e fecha a barra lateral por cima do conteúdo; com o menu aberto, Voltar fecha o menu.
  - Voltar fecha o card aberto; no Dashboard, sai do app.
  - O layout do desktop não muda (conferido com fotos antes e depois).

### T-32 · Cópia do banco no celular
- [ ] Concluída
- **Objetivo:** como o banco do celular é independente (D48), permitir exportar e importar o arquivo `.db`. Serve de backup e também para começar o celular com uma cópia do banco do PC (cópia única, não sincronização).
- **Arquivos:** `src/mobile/` (exportar e importar), `src/renderer/features/config/`, `src/main/db/migrate.ts` (banco importado de versão antiga é migrado; de versão mais nova é recusado, D16)
- **Depende de:** T-30
- **Aceite:**
  - Exportar gera um `.db` que o app do desktop abre.
  - Importar o `spend.db` do PC mostra os mesmos números no Dashboard do celular.
  - Arquivo inválido é recusado sem apagar o banco atual.
  - O FileProvider (`res/xml/file_paths.xml`, hoje com o `external-path` do template) expõe só a pasta da exportação (revisão da T-28).

### T-33 · APK de release e auditoria mobile
- [ ] Concluída
- **Objetivo:** APK assinado com ícone e splash do SPEND, e metas do SPEC §1.4 medidas no celular.
- **Arquivos:** `android/` (ícone, splash, versão), assinatura com keystore fora do repositório (e no `.gitignore`), `PLAN.md` (medição)
- **Depende de:** T-31, T-32
- **Aceite:**
  - O APK de release instala e abre num celular real, sem cabo nem Android Studio.
  - JS ≤ 350 KB gzip (o `.wasm` do sql.js medido à parte), abertura a frio até o Dashboard ≤ 2 s e tamanho do APK registrado.
  - Senha e arquivo da keystore fora do git (`git grep` sem resultado).

---

## Backlog (fora do SPEC; só com pedido explícito)
- Cartões com fechamento/vencimento (ex-D2)
- Gasto fixo com periodicidade anual provisionada em 1/12 (ex-D3)
- Seed de desenvolvimento (`npm run seed`)
- Backup e restauração do `.db`
- Eval automatizado do agente (`npm run eval:agent`)
- 13º e férias como receitas
- Importar gastos fixos de CSV
