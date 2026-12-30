# Etapa 2d3 — índices por empresa e fim do DEFAULT: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nada mais nasce na empresa modelo por acaso. O banco recusa uma gravação sem `company_id`, e as listas usam índices que começam pela empresa.

**Architecture:** Uma migration faz duas coisas:
- tira o `DEFAULT` de `company_id` das 35 colunas que têm hoje;
- troca os índices de listas por índices que começam por `company_id`.

Antes dela, tudo o que ainda grava sem dizer a empresa passa a dizer: os testes, os seeds e o script de preços. O código das requisições já grava com `withCompany` desde a 2b.

**Tech Stack:** Knex/Postgres 16, Jest com banco real.

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md`, seções 7.1, 7.2 e 8 ("Migração"). A migration da etapa 1 (`20261228_create_companies_and_company_id.ts`) já diz: "A etapa 2 tira o DEFAULT quando o código passar a gravar a empresa".

**Branch:** `feat/etapa-2d3-indices-e-fim-do-default`, a partir da `main`.

## Global Constraints

- "Toda tabela de dados ganha `company_id uuid not null references companies`" (7.2). Sem `DEFAULT`, `not null` passa a valer de fato.
- "Índice em `company_id` em toda tabela grande (orçamentos, itens, OS, clientes, pagamentos, agenda, auditoria). Os índices compostos de hoje que servem para listas passam a começar por `company_id`" (7.2).
- A empresa modelo "fica com a tabela de preços, os modelos de produto, os exemplos de orçamento e os parâmetros que já existem" (7.1).
- "Cada migration precisa de um `down` que funcione" (8).
- A suíte de hoje continua passando: backend 93 suítes / 772 testes, frontend 5 arquivos / 41 testes. Não se apaga teste nem se afrouxa regra.
- `audit_logs.company_id` continua aceitando nulo (7.2). Só perde o `DEFAULT`.
- Português simples em mensagens, comentários e PR.

## O que já foi medido

Teste feito no banco de teste, sem `DEFAULT` nas 35 colunas e com o código da `main` (f739b5c): 11 suítes e 57 testes falham. Todas as falhas são `null value in column "company_id"`, em gravações feitas direto pelos testes: `clients` (72), `users` (14), `accessories` (8), `glass_prices` (6), `labor_prices` (6), `budgets` (2). As suítes são:
- `budgetFlow`, `controllers/ordersControllers`, `database/__tests__/empresas`, `scripts/__tests__/limparDadosTeste`;
- `budgets.service`, `glassMatching`, `pricing.handlers`, `clients.service`, `config.service`, `gdpr.service`, `rag.service`.

No código fora dos testes, as gravações sem `withCompany` são:
- `gdpr.service` e `notifications.service`, que já põem `company_id` direto;
- os seeds (`src/database/seeds/*`), que a CI roda em `test:setup`;
- o script `src/database/scripts/atualizarPrecos.ts`.

## Fora desta parte (fica como está)

- **Etapa 3:** RLS e a transação com `app.company_id`.
- As sequências globais antigas (`CREATE SEQUENCE` da numeração). O desenho manda removê-las "numa migration final" (7.4).
- O índice simples `<tabela>_company_id_idx` da etapa 1 fica. Ele serve às consultas que filtram só pela empresa.

## Review Focus

1. **Gravação que nenhum teste exercita.** Um caminho do código que grava sem `company_id` e nenhum teste chama passa a dar 500 em produção. A Task 2 inclui uma busca por `.insert(` e `INSERT INTO` fora dos testes, e cada resultado vai para o ledger com o motivo de estar certo.
2. **Script de preços em banco com várias empresas.** `atualizarPrecos` procura o preço pelo nome em todas as empresas. Com duas vidraçarias, ele mudaria o preço da outra. Passa a mexer só na empresa modelo. Teste na Task 1.
3. **`down` da migration.** Ele devolve o `DEFAULT` nas mesmas 35 colunas e os índices antigos. Teste na Task 2.
4. **Nome de índice repetido.** O índice novo não pode ter o nome de um que já existe, e o `down` não pode apagar índice da etapa 1. Teste na Task 2: depois do `down`, a lista de índices é igual à de antes.
5. **Seeds na CI.** Os seeds gravam na empresa modelo e continuam rodando do zero (`test:setup`). Teste: o job de backend da CI.

---

### Task 1: Nada grava contando com o DEFAULT

**Files:**
- Modify: os 11 arquivos de teste da lista acima, só nas gravações diretas no banco
- Modify: `backend/src/database/seeds/*.ts`
- Modify: `backend/src/database/scripts/atualizarPrecos.ts`
- Test: `backend/src/database/scripts/__tests__/atualizarPrecos.test.ts`

**Interfaces:**
- Consumes: `TEMPLATE_COMPANY_ID`, de `backend/src/shared/companies.ts`.
- Produces: `export async function aplicarTabela(trx: Knex.Transaction): Promise<Linha[]>`, em `atualizarPrecos.ts`. É o corpo de hoje da transação, sem a simulação. `run()` passa a rodar só quando o arquivo é chamado direto (`require.main === module`).

- [ ] **Step 1: Escrever o teste do script** (`atualizarPrecos.test.ts`, banco real)

Tudo dentro de `db.transaction`, desfeita no fim com um erro de sentinela, como no teste da migration da 2d1:
- pegue `NOME`, o primeiro item de `VIDROS` com `origem !== 'mantido'`;
- crie a empresa B na transação e um vidro de B com o nome `NOME` e `sell_price: 1.23`;
- renomeie, na transação, o vidro da empresa modelo que tem esse nome (se existir) para `NOME + ' (antigo)'`. Assim, a busca sem filtro de empresa só acha o vidro de B;
- `await aplicarTabela(trx)`;
- o vidro de B continua com `sell_price` 1.23;
- a empresa modelo tem um vidro com o nome `NOME` e o preço da tabela.

Nome do teste: `'o script de preços só mexe na empresa modelo'`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/database/scripts/__tests__/atualizarPrecos.test.ts`
Expected: FAIL, porque `aplicarTabela` não existe.

- [ ] **Step 3: Implementar o script**

- `findByName` filtra por `company_id = TEMPLATE_COMPANY_ID`.
- As três inserções gravam `company_id: TEMPLATE_COMPANY_ID`.
- Os `update` usam o `id` da linha achada, como hoje.
- Comentário no topo: "Mexe só na empresa modelo: é a tabela inicial das vidraçarias novas (seção 7.1)."

- [ ] **Step 4: Rodar e ver passar**

Run: `npx jest --runInBand src/database/scripts/__tests__/atualizarPrecos.test.ts`
Expected: PASS.

- [ ] **Step 5: Testes e seeds sem o DEFAULT**

- Nas 11 suítes, cada gravação direta no banco que não diz a empresa passa a dizer `company_id: TEMPLATE_COMPANY_ID`. A exceção é o teste da etapa 1 que confere o `DEFAULT`, que fica para a Task 2.
- Os seeds gravam `company_id: TEMPLATE_COMPANY_ID` em cada linha.
- Nenhuma asserção muda.

Para conferir, use o mesmo teste já medido:
- tire o `DEFAULT` no banco de teste (um `DO` que faz `ALTER TABLE ... ALTER COLUMN company_id DROP DEFAULT` nas 35 colunas);
- rode a suíte inteira;
- devolva o `DEFAULT` com o `SET DEFAULT` da empresa modelo.

Expected: sem o `DEFAULT`, só falha `empresas.test.ts` › `'dado gravado sem company_id fica com a empresa modelo'`. Com o `DEFAULT`, a suíte inteira passa.

Se o banco de teste já estiver preenchido, os seeds não rodam de novo nele. Para conferir os seeds, rode `npx knex --knexfile src/knexfile.ts seed:run --env test` com o `DEFAULT` tirado. Expected: sem erro.

- [ ] **Step 6: Commit**

```bash
git add backend/src
git commit -m "test: testes, seeds e script de preços gravam a empresa"
```

---

### Task 2: Migration sem DEFAULT e com índices por empresa; suíte, README e PR

**Files:**
- Create: `backend/src/database/migrations/20261230_sem_default_de_empresa_e_indices.ts`
- Modify: `backend/src/database/__tests__/empresas.test.ts` (o teste do `DEFAULT`)
- Test: `backend/src/database/__tests__/semDefaultDeEmpresa.test.ts`
- Modify: `README.md` (números dos testes)

**Interfaces:**
- Consumes: nada das tarefas anteriores além de a suíte já passar sem o `DEFAULT`.
- Produces: a migration. `up` e `down` recebem `Knex` (ou a transação, no teste).

Índices da migration. O nome novo termina em `_por_empresa`; o antigo é apagado no `up` e recriado no `down`:

| Tabela | Índice novo | Índice antigo que sai |
|---|---|---|
| `budgets` | `(company_id, created_at)` | `idx_budgets_created_at` |
| `budgets` | `(company_id, status)` | `idx_budgets_status` |
| `budgets` | — | `idx_budgets_number` (já coberto por `budgets_company_number_unique`) |
| `work_orders` | `(company_id, status)` | `idx_work_orders_status` |
| `work_orders` | — | `idx_work_orders_number` (já coberto por `work_orders_company_number_unique`) |
| `budget_items` | `(company_id, budget_id)` | nenhum |
| `schedule_events` | `(company_id, start_time, end_time)` | `idx_schedule_events_time` |
| `notifications` | `(company_id, user_id, read)` | `notifications_user_id_read_index` |
| `notifications` | `(company_id, created_at)` | `notifications_created_at_index` |
| `audit_logs` | `(company_id, created_at)` | nenhum |
| `ai_learning_logs` | `(company_id, created_at)` | `idx_ai_logs_created` |

O `down` recria cada índice antigo com a mesma definição de hoje (`pg_indexes.indexdef`) e põe de volta o `DEFAULT '<empresa modelo>'::uuid` nas mesmas colunas.

A lista das colunas vem do banco, numa consulta a `information_schema.columns`: todas as `company_id` com `column_default` não nulo. Quem não tem `DEFAULT` hoje (`company_counters`) fica de fora. O `down` precisa da mesma lista, então a migration guarda os nomes das tabelas numa constante, conferida contra o banco no teste.

- [ ] **Step 1: Escrever os testes** (`semDefaultDeEmpresa.test.ts`, banco real)

- `'gravar sem empresa dá erro'`:
  - para `clients`, `budgets`, `glass_prices` e `notifications`, um `insert` sem `company_id` rejeita com `not-null`;
  - para `audit_logs`, o `insert` sem `company_id` grava `company_id` nulo (7.2).
- `'nenhuma coluna company_id tem DEFAULT'`: a consulta a `information_schema.columns` devolve 0 linhas.
- `'listas têm índice começando pela empresa'`: cada índice novo da tabela existe em `pg_indexes`, e o `indexdef` começa por `(company_id,`.
- `'a migration volta e vai de novo'`, no padrão da 2d1, numa transação desfeita com erro de sentinela:
  - `migration.down(trx)`;
  - depois do `down`, as 35 colunas têm `DEFAULT` com a empresa modelo, e os índices antigos existem com o mesmo `indexdef` de antes da migration;
  - `migration.up(trx)`;
  - depois do `up`, vale de novo o que os testes acima conferem.

No `empresas.test.ts`, o teste `'dado gravado sem company_id fica com a empresa modelo'` passa a ser `'dado gravado sem company_id é recusado'`: o mesmo `insert` em `clients` rejeita com `not-null`. É a regra nova do desenho, e não um afrouxamento: o comentário da migration da etapa 1 já previa essa troca.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/database/__tests__/semDefaultDeEmpresa.test.ts src/database/__tests__/empresas.test.ts`
Expected: FAIL, porque a migration não existe e a gravação sem empresa ainda passa.

- [ ] **Step 3: Implementar a migration e aplicar no banco de teste**

Run: `npx knex --knexfile src/knexfile.ts migrate:latest --env test`
Expected: `Batch N run: 1 migrations`.

- [ ] **Step 4: Rodar e ver passar; suíte inteira**

Run, nesta ordem:
- `npx jest --runInBand src/database`;
- a suíte inteira em segundo plano, com o log na pasta do plano;
- `npx tsc --noEmit -p tsconfig.json`;
- `npx eslint .`;
- no frontend, `npm test` e `npm run build`.

Expected:
- tudo passando;
- `tsc` sem erro;
- `eslint` sem erro e com no máximo 58 avisos.

Depois, a busca da Review Focus 1: `grep -rnE "\.insert\(|INSERT INTO" backend/src --include=*.ts`, fora de `__tests__`, `migrations` e `seeds`. Cada resultado que não usa `withCompany` vai para o ledger com o motivo de estar certo.

- [ ] **Step 5: Commit, README, push e PR**

No README, atualize o número de testes do backend com o da última execução.

```bash
git add backend/src/database README.md
git commit -m "feat(banco): company_id sem DEFAULT e índices de listas por empresa"
```

O PR leva:
- os números de testes que rodaram de verdade;
- o aviso de que, depois desta migration, uma gravação sem empresa dá erro em vez de cair na empresa modelo;
- os passos da VPS, com backup antes, pois esta parte tem migração.

Antes da migração, confira na VPS se há `company_id` nulo em alguma tabela fora de `audit_logs`. Expected: nenhuma linha.

```bash
cd /root/vidracaria-app
git pull
docker compose build backend frontend
B=/root/backups-manuais/antes-etapa2d3-$(date +%Y%m%d_%H%M%S).dump
docker exec vidracaria-db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$B" && chmod 600 "$B"
docker exec -i vidracaria-db pg_restore -f /dev/null < "$B" && echo "backup inteiro"
docker compose --profile tools run --rm migrate
docker compose up -d backend frontend
docker compose ps
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health
```

Push e PR vão direto, sem pedir. Espere a CI. Não junte o PR.
