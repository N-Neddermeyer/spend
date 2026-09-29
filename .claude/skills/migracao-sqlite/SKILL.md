---
name: migracao-sqlite
description: Como alterar o schema do SQLite com migrações versionadas. Use sempre que for criar ou alterar tabela, coluna ou índice.
---
# Migração SQLite

Nunca altere tabela direto nem edite migração já existente.

1. Crie `src/main/db/migrations/NNN_descricao.sql` com o próximo número (ex.: `004_add_prazo_wishlist.sql`).
2. O runner compara com `PRAGMA user_version` e aplica, em transação, só as migrações novas, atualizando `user_version` ao final.
3. Valores monetários: coluna `INTEGER` (centavos). Datas: `TEXT` ISO. JSON: `TEXT` validado na aplicação.
4. SQLite tem `ALTER TABLE` limitado: para mudar tipo ou remover coluna, crie tabela nova, copie os dados, apague a antiga e renomeie.
5. Teste a migração num banco com dados de exemplo antes de rodar no banco real, e faça backup do `.db` do usuário antes.
