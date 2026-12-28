# Etapa 1 — Base multiempresa: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar a tabela `companies` com a empresa modelo e pôr `company_id` em todas as tabelas de dados, sem mudar nada no funcionamento do sistema.

**Architecture:** Uma migration só cria `companies`, a empresa modelo com id fixo, e adiciona `company_id uuid NOT NULL DEFAULT <id da modelo> REFERENCES companies` nas 35 tabelas de dados. O `DEFAULT` faz o código de hoje, que não conhece empresa, continuar gravando sem mudar nada. Os dados que já existem caem na empresa modelo. A etapa 2 tira o `DEFAULT` quando o código passar a gravar a empresa do contexto.

**Tech Stack:** Knex (migrations em TypeScript), Postgres 16, Jest com banco real.

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md` (seções 7.1, 7.2, 8 "Migração" passo 1, 9 "Migração", 10 etapa 1).

## Global Constraints

- "O sistema funciona igual" (seção 10, etapa 1): nenhuma rota, tela ou teste muda de comportamento.
- A suíte de hoje continua passando: backend 66 suítes / 631 testes, frontend 4 arquivos / 37 testes. Não se apaga teste nem se afrouxa regra.
- Migrations rodam com o superusuário (serviço `migrate` do compose). O app usa `vidracaria_app`, que recebe permissão nas tabelas novas pelos `ALTER DEFAULT PRIVILEGES` de `scripts/db-criar-usuario-app.sh`.
- "Cada migration precisa de um `down` que funcione" (seção 8).
- `companies`: `id` (uuid), `name`, `cnpj`, `status` (`ATIVA` | `BLOQUEADA`), `blocked_reason`, `created_at`, `updated_at`, `deleted_at`, mais `is_template`.
- Empresa modelo: nome `Modelo da plataforma`, `is_template = true`. "Não pode ser bloqueada nem apagada" (7.1).
- Globais, sem `company_id`: `knex_migrations`, `knex_migrations_lock` e as tabelas da plataforma (só `companies` nesta etapa).
- `audit_logs.company_id` aceita nulo (7.2). Nas outras tabelas, `NOT NULL`.
- `system_parameters`: a chave primária passa de `key` para `(company_id, key)`. `company_settings`: `company_id` único (7.2).
- Fica para a etapa 2: campos únicos por empresa (7.3), contadores (7.4), índices compostos que começam por `company_id`, `companyId` no token e no contexto. Fica para a etapa 3: RLS.
- Português simples nos comentários, mensagens e PR.

## Review Focus

1. **Dados que já existem em produção** (preços, modelos, parâmetros, o admin, `company_settings`): depois da migration, todos devem estar na empresa modelo, e o total de linhas de cada tabela deve ser igual ao de antes. Teste "todo dado que já existia fica com a empresa modelo" (Task 1) mais a conferência de contagens na VPS (seção "Depois do merge").
2. **Código que grava sem saber de empresa** (todo `insert` de hoje): deve continuar funcionando e cair na empresa modelo. Teste "dado gravado sem company_id fica com a empresa modelo" (Task 1) mais a suíte inteira.
3. **Voltar a migration** (`migrate:down`): deve deixar o banco como antes, e `migrate:latest` de novo deve funcionar. Passo de verificação da Task 1.
4. **SQL de limpeza da etapa 0** (`scripts/sql/limpar-dados-teste.sql`): apaga toda tabela fora da lista do que fica, com `RESTRICT`. Com `companies` fora da lista, ele falharia, e o teste dele quebraria na CI. Task 2.
5. **Permissão do app na tabela nova:** em produção, `vidracaria_app` precisa ler `companies`, senão a FK e as etapas seguintes quebram. Conferência na VPS (seção "Depois do merge"). Não dá para testar na CI, porque lá o banco não tem esse usuário.

---

### Task 1: Tabela `companies`, empresa modelo e `company_id` em todas as tabelas

**Files:**
- Create: `backend/src/database/migrations/20261228_create_companies_and_company_id.ts`
- Create: `backend/src/shared/companies.ts`
- Test: `backend/src/database/__tests__/empresas.test.ts` (fora da pasta de migrations, para o Knex não tentar carregar o teste como migration)

**Interfaces:**
- Produces: `export const TEMPLATE_COMPANY_ID = '00000000-0000-4000-8000-000000000001';` em `backend/src/shared/companies.ts`. A migration repete o valor literal, com um comentário dizendo de onde ele vem: migration é histórico e não importa código do app. O teste confere que os dois são iguais.
- Produces (banco): tabela `companies`, coluna `company_id` nas 35 tabelas, índices `<tabela>_company_id_idx`.

- [ ] **Step 1: Escrever os testes**

Arquivo `backend/src/database/__tests__/empresas.test.ts`, com banco real. Cada teste que grava roda numa transação desfeita no fim, mesmo padrão de `emTransacaoDesfeita` em `backend/src/database/scripts/__tests__/limparDadosTeste.test.ts`. Constantes do teste:

```ts
const GLOBAIS = ['knex_migrations', 'knex_migrations_lock', 'companies'];
const ACEITA_NULO = ['audit_logs'];
const GRANDES = ['budgets', 'budget_items', 'work_orders', 'clients', 'payments', 'schedule_events', 'audit_logs'];
```

Testes:
- `'cria a empresa modelo com id fixo'`: `companies` tem exatamente 1 linha com `is_template = true`, com `id = TEMPLATE_COMPANY_ID`, `name = 'Modelo da plataforma'`, `status = 'ATIVA'` e `deleted_at = null`.
- `'toda tabela de dados tem company_id ligado a companies'`: para cada tabela base de `public` fora de `GLOBAIS` (lida de `information_schema.tables`, e não de uma lista fixa, para pegar tabela nova esquecida), a coluna `company_id` existe, é `uuid`, `is_nullable = 'NO'` (exceto `ACEITA_NULO`) e tem FK para `companies(id)` (consulta em `information_schema.table_constraints` + `constraint_column_usage`). Comparar com `expect({ tabela, ... }).toEqual({ tabela, ... })`, para a falha dizer qual tabela está errada.
- `'todo dado que já existia fica com a empresa modelo'`: em toda tabela com `company_id`, `count(*) where company_id is distinct from TEMPLATE_COMPANY_ID` = 0. Os seeds rodam depois da migration, então isso também prova o `DEFAULT`.
- `'dado gravado sem company_id fica com a empresa modelo'`: `insert` em `clients` (`name`, `phone`) sem `company_id`, ler de volta, `company_id === TEMPLATE_COMPANY_ID`.
- `'company_id de empresa que não existe é recusado'`: `insert` em `clients` com `company_id` = um uuid novo qualquer → rejeita (FK).
- `'empresa modelo não pode ser bloqueada nem apagada'`: `update companies set status = 'BLOQUEADA'` na modelo → rejeita; `set deleted_at = now()` → rejeita; `insert` de uma segunda empresa com `is_template = true` → rejeita. Cada tentativa dentro de um savepoint (`trx.transaction`), como o teste do `RESTRICT` da etapa 0.
- `'empresa comum pode ser bloqueada'`: `insert` de `{ name: 'Empresa B' }` → `status` padrão `'ATIVA'`; `update` para `'BLOQUEADA'` com `blocked_reason` → aceita; `status = 'OUTRA'` → rejeita.
- `'company_settings tem uma linha por empresa'`: uma segunda linha com o `company_id` da modelo → rejeita; uma linha para a Empresa B → aceita.
- `'system_parameters: a mesma chave pode existir em empresas diferentes'`: pegar uma `key` que já existe na modelo; `insert` da mesma `key` na Empresa B → aceita; `insert` repetido na Empresa B → rejeita.
- `'tabelas grandes têm índice por company_id'`: para cada tabela de `GRANDES`, existe um índice em `pg_indexes` cujo `indexdef` contém `(company_id)`.
- `'TEMPLATE_COMPANY_ID do código é o mesmo da migration'`: ler o arquivo da migration como texto e conferir que ele contém `TEMPLATE_COMPANY_ID`.

- [ ] **Step 2: Rodar e ver falhar**

Preparar o banco descartável, como na etapa 0:
```bash
docker run -d --name vid-ci-db -e POSTGRES_USER=test -e POSTGRES_PASSWORD=test -e POSTGRES_DB=vidtest -p 55432:5432 postgres:16-alpine
docker run -d --name vid-ci-redis -p 56379:6379 redis:7-alpine
cd backend && npm ci
export DATABASE_URL=postgres://test:test@localhost:55432/vidtest TEST_DATABASE_URL=postgres://test:test@localhost:55432/vidtest REDIS_URL=redis://localhost:56379 JWT_SECRET=test-secret NODE_ENV=test
npm run test:setup
npx jest --runInBand src/database/__tests__/empresas.test.ts
```
Expected: FAIL, primeiro por não achar `../../shared/companies`. Com o módulo criado e ainda sem migration: falha em "cria a empresa modelo" (relation "companies" does not exist).

- [ ] **Step 3: `backend/src/shared/companies.ts`**

Só a constante, com um comentário de uma linha: "Empresa modelo da plataforma (seção 7.1 do desenho): guarda a tabela de preços inicial."

- [ ] **Step 4: A migration**

`up(knex)`, numa transação só (é o padrão do Knex):
1. `CREATE TABLE companies`: `id uuid primary key default gen_random_uuid()`, `name varchar(200) not null`, `cnpj varchar(18)`, `status varchar(20) not null default 'ATIVA'` com `CHECK (status in ('ATIVA','BLOQUEADA'))`, `blocked_reason text`, `is_template boolean not null default false`, `created_at`/`updated_at timestamptz not null default now()`, `deleted_at timestamptz`.
2. `CONSTRAINT companies_modelo_sempre_ativa CHECK (NOT is_template OR (status = 'ATIVA' AND deleted_at IS NULL))` e `CREATE UNIQUE INDEX companies_um_modelo ON companies (is_template) WHERE is_template`.
3. `INSERT` da modelo: id `'00000000-0000-4000-8000-000000000001'`, `name 'Modelo da plataforma'`, `is_template true`.
4. Para cada tabela de `TABELAS` (lista fixa na migration, em ordem alfabética, as 35 de hoje: `accessories`, `ai_learning_logs`, `attachments`, `audit_logs`, `budget_examples`, `budget_items`, `budgets`, `client_worksites`, `clients`, `company_settings`, `consents`, `contacts`, `fiscal_config`, `fiscal_invoices`, `gdpr_requests`, `glass_prices`, `install_photos`, `install_signatures`, `labor_prices`, `measurement_photos`, `measurements`, `notifications`, `order_events`, `payments`, `product_templates`, `purchase_items`, `purchase_lists`, `push_subscriptions`, `reference_photos`, `schedule_events`, `system_parameters`, `team_members`, `template_items`, `users`, `work_orders`):
   `ALTER TABLE <t> ADD COLUMN company_id uuid NOT NULL DEFAULT '<id da modelo>' REFERENCES companies(id) ON DELETE RESTRICT`. Em `audit_logs`, sem `NOT NULL`.
   No Postgres 11 ou mais novo, `ADD COLUMN` com `DEFAULT` constante preenche as linhas que já existem sem reescrever a tabela. Por isso não precisa do caminho "aceitar nulo → preencher → `not null`" da seção 8: o resultado é o mesmo. Comentar isso na migration.
5. `CREATE INDEX <t>_company_id_idx ON <t> (company_id)` para `budgets`, `budget_items`, `work_orders`, `clients`, `payments`, `schedule_events`, `audit_logs`.
6. `company_settings`: `ADD CONSTRAINT company_settings_company_id_unique UNIQUE (company_id)`.
7. `system_parameters`: `DROP CONSTRAINT system_parameters_pkey`, `ADD PRIMARY KEY (company_id, key)`. Antes de escrever, conferir o nome real da PK com `\d system_parameters`.

`down(knex)`, na ordem inversa: devolver a PK de `system_parameters` para `(key)`, tirar a `unique` de `company_settings`, tirar os índices, tirar `company_id` de cada tabela (`DROP COLUMN` leva a FK junto), `DROP TABLE companies`. Comentar que o `down` só funciona enquanto existir uma empresa só: com duas, `system_parameters` pode ter a mesma `key` duas vezes.

- [ ] **Step 5: Rodar e ver passar**

Run: `npx jest --runInBand src/database/__tests__/empresas.test.ts`
Expected: PASS, 11 testes.

- [ ] **Step 6: O `down` funciona**

Run, no `backend`, com as mesmas variáveis:
```bash
npx knex --knexfile src/knexfile.ts migrate:down --env test
npx knex --knexfile src/knexfile.ts migrate:latest --env test
```
Expected: os dois sem erro. Entre um e outro, `docker exec vid-ci-db psql -U test -d vidtest -Atc "select count(*) from information_schema.columns where column_name = 'company_id'"` dá `0`; depois do `latest`, dá `35`.

- [ ] **Step 7: Suíte inteira**

Run: `npx jest --runInBand > ../.superpowers/jest-etapa1.log 2>&1; tail -5 ../.superpowers/jest-etapa1.log`
Expected: 67 suítes passando: as 66 de antes mais `empresas.test.ts`. Se um teste antigo falhar só porque uma resposta agora traz `company_id` (comparação de objeto inteiro), é ajuste de teste: registrar no ledger como `Ruling:` e ajustar a comparação para ignorar a coluna nova, sem afrouxar o resto. Qualquer outra falha é defeito da migration.

- [ ] **Step 8: Commit**

```bash
git add backend/src/database/migrations/20261228_create_companies_and_company_id.ts backend/src/shared/companies.ts backend/src/database/__tests__/empresas.test.ts
git commit -m "feat(db): empresas e company_id em todas as tabelas"
```

### Task 2: SQL de limpeza da etapa 0 continua funcionando

**Files:**
- Modify: `scripts/sql/limpar-dados-teste.sql` (lista do que fica)
- Modify: `scripts/limpar-dados-teste.sh` (mensagem "Fica:")
- Modify: `backend/src/database/scripts/__tests__/limparDadosTeste.test.ts` (`MANTIDAS`)
- Modify: `README.md` (números dos testes)

**Interfaces:**
- Consumes: tabela `companies` (Task 1).

- [ ] **Step 1: Ver o teste falhar com a Task 1 aplicada**

Run: `npx jest --runInBand src/database/scripts`
Expected: FAIL nos testes que rodam o SQL, com erro do Postgres sobre `TRUNCATE` numa tabela referenciada por chave estrangeira (`companies`). Se passar, o `RESTRICT` não está fazendo o que a etapa 0 prometeu: parar e investigar antes de seguir.

- [ ] **Step 2: Corrigir**

- Pôr `'companies'` na lista do que fica, no SQL e em `MANTIDAS` do teste. As empresas não são dado de teste: a modelo guarda a tabela de preços.
- Acrescentar `companies` na linha "Fica:" do script.
- Acrescentar ao teste `'apaga os dados de teste...'` a conferência de que, depois do SQL, a empresa modelo continua lá e a nova linha de `company_settings` ficou com `company_id = TEMPLATE_COMPANY_ID`.

- [ ] **Step 3: Ver passar e rodar a suíte**

Run: `npx jest --runInBand src/database/scripts`, depois a suíte inteira.
Expected: 4 testes passando, e a suíte com 67 suítes e o novo total de testes (631 + os 11 da Task 1), todos passando.

- [ ] **Step 4: README e commit**

No README, trocar "66 suítes e 631 testes" pelos números que a suíte mostrou de verdade.

```bash
git add scripts/sql/limpar-dados-teste.sql scripts/limpar-dados-teste.sh backend/src/database/scripts/__tests__/limparDadosTeste.test.ts README.md
git commit -m "fix(scripts): limpeza mantém a tabela de empresas"
```

Depois: push do branch e PR com os números de testes que rodaram de verdade e os passos da VPS abaixo. Esperar a CI. Não juntar o PR.

---

## Depois do merge (na VPS, quem roda é o Maicon)

O serviço `migrate` usa a imagem `vidracaria-backend` já construída. Por isso a imagem precisa ser construída antes, senão o `migrate` não vê a migration nova. E o backend precisa ser recriado no fim (`up -d`, não `restart`), senão continua rodando o código antigo, que grava a configuração fiscal do jeito antigo e dá erro 500 com o banco novo.

Imagem nova, backup conferido e contagens:
```bash
cd /root/vidracaria-app
git pull
docker compose build backend
B=/root/backups-manuais/antes-etapa1-$(date +%Y%m%d_%H%M%S).dump
docker exec vidracaria-db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$B" && chmod 600 "$B"
docker exec -i vidracaria-db pg_restore -f /dev/null < "$B" && echo "backup inteiro"
docker exec -i vidracaria-db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At' > /root/contagens-antes-etapa1.txt <<'SQL'
select table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I', table_name), false, true, '')))[1]::text::int
from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1;
SQL
```

Migration e conferência:
```bash
docker compose --profile tools run --rm migrate
docker exec -i vidracaria-db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At' > /root/contagens-depois-etapa1.txt <<'SQL'
select table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I', table_name), false, true, '')))[1]::text::int
from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1;
SQL
diff /root/contagens-antes-etapa1.txt /root/contagens-depois-etapa1.txt
docker exec -i vidracaria-db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At' <<'SQL'
select has_table_privilege('vidracaria_app', 'companies', 'select');
SQL
docker compose up -d backend
docker compose ps backend
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health
```

Esperado:
- "backup inteiro" aparece;
- o `diff` mostra só duas diferenças: a linha nova `companies|1` e `knex_migrations` subindo 1 (de 32 para 33), que é o registro da própria migration;
- a permissão dá `t`;
- o `docker compose ps backend` mostra o container criado agora, e não "3 days ago";
- o `/health` dá `200`;
- o login com o admin de hoje continua funcionando.

Se algo der errado, não tente voltar sozinho: me chame. O backup acima e o `down` da migration desfazem a etapa.
