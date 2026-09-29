---
name: nova-feature
description: Procedimento para implementar qualquer funcionalidade nova no app que atravesse camadas (core, banco, IPC, UI). Use ao começar uma feature da lista de fases do CLAUDE.md.
---
# Nova feature

Siga as etapas em ordem. Não pule para a UI antes do core estar testado.

1. **Escopo** — confirme em qual fase do CLAUDE.md a feature está. Se for de fase futura, pare e avise.
2. **Core** — implemente a lógica pura em `src/core/` (sem Electron, sem I/O), com valores em centavos.
3. **Testes** — escreva testes Vitest cobrindo: caso normal, limite (zero, última parcela, virada de ano) e entrada inválida. Rode antes de seguir.
4. **Banco** — se precisar mudar o schema, use a skill `migracao-sqlite`.
5. **IPC** — crie o handler no main (`src/main/ipc/`), valide a entrada com zod e exponha só o necessário no `preload`.
6. **UI** — componente React consumindo a API do preload; formatação BRL só aqui.
7. **Validação** — acione o subagente `testador`, depois o `revisor`. Corrija bloqueantes antes de dar a tarefa como pronta.
8. **Resumo** — ao final, liste arquivos criados/alterados e o que ficou pendente.
