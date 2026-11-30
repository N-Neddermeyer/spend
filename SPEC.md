# SPEC — SPEND

App desktop local de controle de gastos pessoal. Um usuário, offline, Windows.
Este documento define **o que** construir e **com que padrão**. O CLAUDE.md define regras operacionais; em conflito, esta spec vence em qualidade de código e o CLAUDE.md vence em escopo.

---

## 1. Princípios (não negociáveis)

### 1.1 DRY — uma fonte de verdade para cada coisa
| Conceito | Fonte única | Proibido |
|---|---|---|
| Tipos e validação | schema zod em `src/shared/` (tipo inferido com `z.infer`) | declarar o mesmo tipo à mão em outro lugar |
| Canais IPC | mapa tipado em `src/shared/ipc.ts` (nome + input + output) | string de canal digitada solta no main ou no preload |
| Dinheiro | `core/money.ts` (centavos) + componente `<Money />` | `Intl.NumberFormat` ou `/ 100` espalhado |
| Cores, espaçamento, raio, fonte | tokens em `renderer/theme/tokens.css` | hex, px mágico ou cor inline em componente |
| Configuração | tabela `config` + `shared/defaults.ts` | constante de negócio hardcoded |

Regra prática: se o mesmo trecho aparece pela **segunda** vez, extraia.
Mas não crie abstração para um uso só — duplicação é melhor que abstração errada.

### 1.2 Organização — separado por domínio, não por tipo de arquivo
Cada domínio (renda, impostos, gastos-fixos, parcelados, dashboard, wishlist) tem seus arquivos juntos em cada camada. Encontrar tudo sobre "parcelados" deve ser um `grep` só.

### 1.3 Legível e conciso
- Nomes explícitos substituem comentários (`calcularSobraMensal`, não `calc2`).
- Comentário só para explicar **porquê** (regra fiscal, contorno de bug). Nunca o **quê**.
- Sem código comentado, sem JSDoc óbvio, sem `console.log` esquecido.
- Funções curtas, uma responsabilidade. Arquivo passando de ~200 linhas é sinal para dividir.
- Early return em vez de `if` aninhado.

### 1.4 Leve — sem bloatware
- Toda dependência precisa justificar seu peso. Prefira API nativa (Intl, Date, fetch, CSS) a biblioteca.
- **Proibidos**: kits de UI (MUI, Ant, Chakra), gerenciadores de estado globais (Redux, MobX), lodash, moment/dayjs, CSS-in-JS em runtime, ORMs.
- Estado: `useState`/`useReducer` + hooks por domínio. Contexto React só para tema.
- Navegação: estado simples entre poucas telas, sem roteador.
- Telas fora do dashboard carregadas com `React.lazy`.

Metas (verificar no build):
| Métrica | Meta |
|---|---|
| JS do renderer (gzip) | ≤ 350 KB |
| Abertura a frio até o dashboard | ≤ 2 s |
| RAM em repouso | ≤ 200 MB |
| Dependências de produção | ≤ 10 |

### 1.5 Editável
- Mudar uma cor, uma faixa de imposto ou um texto da UI exige mexer em **um** lugar.
- Adicionar um domínio novo segue o mesmo molde dos existentes (ver §3).
- Nada de "mágica": sem geração de código, sem decorators, sem reflexão.

### 1.6 Visual — bonito e simples
- Moderno e limpo: muito espaço negativo, hierarquia por tamanho e peso de fonte.
- Fundo `#17292B`, destaque `#376166` e neutros derivados; acentos coloridos (ciano, menta, âmbar, coral, rosa, violeta, céu) identificam domínios no menu, nos cards e nos gráficos, sempre definidos nos tokens.
- Escala de espaçamento em múltiplos de 4 px. Raio único para cards e inputs.
- Fonte Inter, no máximo 2 pesos (400 e 600). Ícones lucide-react, traço fino.
- Sombras suaves e gradientes sutis só em superfícies e acentos; sem animações longas. Transições ≤ 150 ms.
- Contraste de texto AA no mínimo.

---

## 2. Stack
Electron (electron-vite) · React · TypeScript strict · SQLite (better-sqlite3) · zod · recharts · Vitest · lucide-react · @fontsource-variable/inter.
Mobile (Android, D48): Capacitor 7 (`@capacitor/core`, `@capacitor/filesystem`; `@capacitor/cli` e `@capacitor/android` no dev) · sql.js (D49).
Qualquer dependência fora desta lista precisa de aprovação.

---

## 3. Estrutura de diretórios

```
src/
  shared/                 # compartilhado entre main e renderer
    schemas/<dominio>.ts  # zod + tipos inferidos
    ipc.ts                # contrato de todos os canais
    defaults.ts
  core/                   # lógica pura, sem I/O, 100% testada
    money.ts
    <dominio>/<dominio>.ts + <dominio>.test.ts
  main/
    db/
      connection.ts
      migrations/NNN_*.sql
      repositories/<dominio>.ts
    ipc/<dominio>.ts      # handlers; registrados em loop a partir de shared/ipc.ts
    index.ts
  preload/index.ts        # expõe API gerada a partir de shared/ipc.ts
  renderer/
    theme/tokens.css
    ui/                   # componentes base: Button, Card, Input, Money, Logo
    features/<dominio>/   # telas, componentes e hooks do domínio
    App.tsx
  agent/                  # Fase 2
  mobile/                 # Fase 4: entrada do app Android e `window.api` do celular (D48)
```

Molde de um domínio novo: schema em `shared/` → lógica em `core/` com teste → migração → repository → handler IPC → pasta em `renderer/features/`.

Regras de dependência entre camadas:
- `core` não importa nada do projeto além de `shared`.
- `renderer` nunca importa de `main`, `core` só quando for função pura de apresentação.
- `mobile` (D48) monta o `window.api` do celular com handlers e repositórios de `main`; nem `renderer` nem `main` importam de `mobile`.
- `ui/` não conhece domínio; `features/` usam `ui/`.

---

## 4. Requisitos funcionais

### Fase 1 — Núcleo
- **RF-01 Renda**: cadastrar salário bruto com data de vigência; manter histórico.
- **RF-02 Impostos**: calcular INSS e IRRF a partir das faixas vigentes em `tabelas_impostos`; exibir líquido.
- **RF-03 Gastos fixos**: CRUD com nome, valor, dia de vencimento, categoria e ativo/inativo.
- **RF-04 Parcelados**: CRUD com valor total, nº de parcelas e data da 1ª; parcela do mês calculada.
- **RF-05 Dashboard**: 3 cards (líquido, comprometido, sobra) + Sankey Bruto → Impostos/Líquido → Gastos/Parcelas/Sobra, com um acento por nó.
- **RF-06 Projeção**: sobra mensal dos próximos 12 meses considerando fim de parcelas.
- **RF-07 Categorias**: com coluna `cor` opcional (personalização vem depois).

### Fase 2 — Wishlist e agente
- **RF-08** Cadastrar item desejado; agente desambigua, especifica e cota (ver CLAUDE.md).
- **RF-09** Histórico de cotações por item.
- **RF-10** Marcar como comprado gera gasto à vista ou parcelado.

### Fase 3 — Inteligência
- **RF-11** "Posso comprar?": simula impacto nos próximos 12 meses.
- **RF-12** À vista × parcelado considerando CDI configurável.
- **RF-13** Limite de comprometimento da renda com alerta.
- **RF-14** Personalização de cores (globais e por categoria).

---

## 5. Requisitos não funcionais
- **RNF-01** Offline: única rede permitida é Ollama local e o provider de busca (Fase 2).
- **RNF-02** Segurança Electron: `contextIsolation: true`, `nodeIntegration: false`, toda entrada IPC validada com zod.
- **RNF-03** Dinheiro em centavos inteiros em todas as camadas.
- **RNF-04** Dados em `app.getPath('userData')`; migrações versionadas via `PRAGMA user_version`.
- **RNF-05** TypeScript `strict`, sem `any` (use `unknown` + zod).

---

## 6. Definição de pronto
Uma tarefa só está pronta quando:
- [ ] `npm run typecheck`, `npm run lint` e `npm test` passam
- [ ] toda lógica nova em `core/` tem teste
- [ ] nenhum hex fora de `tokens.css` (`grep -rE "#[0-9a-fA-F]{3,6}" src --include=*.tsx`)
- [ ] nenhuma dependência nova sem aprovação
- [ ] nenhum trecho duplicado que deveria estar em `shared/`, `core/` ou `ui/`
- [ ] subagente `revisor` aprovou
