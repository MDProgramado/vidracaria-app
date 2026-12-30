# Etapa 2d1 — Numeração por empresa: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada empresa conta do 1 o número do orçamento, o número da OS e o código do cliente. Os números não se repetem dentro da empresa, nem com gravações ao mesmo tempo.

**Architecture:**
- Tabela nova `company_counters (company_id, name, value)`.
- Uma função só, `proximoNumero(nome, conn)`, em `backend/src/shared/contadores.ts`. Ela tira o próximo número com um `INSERT ... ON CONFLICT DO UPDATE ... RETURNING value`, dentro da mesma transação que grava o orçamento, a OS ou o cliente. A trava de linha do Postgres impede dois números iguais.
- O número novo nunca fica abaixo do maior que a empresa já tem. Assim, a empresa de hoje continua de onde está, e não volta para o 1.
- O banco passa a recusar número repetido na mesma empresa: únicos por `(company_id, number)` em `budgets` e `work_orders`, e por `(company_id, code)` em `clients`.

**Tech Stack:** Express, Knex/Postgres 16, Jest com banco real e supertest.

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md`. Seções usadas: 7.3 (campos únicos), 7.4 (numeração por empresa), 8 (migração com `down`) e 9 (teste de numeração). A divisão da etapa 2d (2d1 numeração, 2d2 IA e jobs, 2d3 índices e fim do `DEFAULT`) foi combinada com o Maicon.

**Branch:** `feat/etapa-2d1-numeracao-por-empresa`, a partir da `main`.

## Global Constraints

- "Cada empresa conta do 1: orçamento, OS e código do cliente" (7.4).
- "O próximo número sai com `UPDATE ... SET value = value + 1 RETURNING value`, dentro da mesma transação que grava o orçamento ou a OS. A trava de linha do Postgres evita dois números iguais em gravações simultâneas" (7.4).
- "`clients.code` vira único por `(company_id, code)`. Número de orçamento e de OS: únicos por `(company_id, number)`" (7.3).
- "As sequências globais ficam no banco até o fim do projeto e são removidas numa migration final" (7.4). Não apague `budget_number_seq` nem `order_number_seq`.
- "Cada migration precisa de um `down` que funcione" (8).
- Decidido com o Maicon: o contador começa no maior número que a empresa já tem, não no 1 fixo. Para uma empresa nova e vazia, isso dá 1.
- A suíte de hoje continua passando: backend 88 suítes / 747 testes, frontend 5 arquivos / 41 testes. Não se apaga teste nem se afrouxa regra.
- `currentCompanyId()` fora de uma requisição continua falhando com "Requisição sem empresa no contexto".
- Português simples em mensagens, comentários e PR.

## Helpers que já existem

- `scoped(tabela, conn = db)` e `withCompany(linha | linhas)`, em `backend/src/shared/companyScope.ts`.
- `runAsCompany(companyId, fn)` e `currentCompanyId()`, em `backend/src/shared/companyContext.ts`.
- `criarEmpresaDeTeste(nome)` → `{ companyId, userId, token }` (ADMIN), `apagarEmpresaDeTeste(id)` e `itNaEmpresa(nome, fn, companyId = empresa modelo)`, em `backend/src/__tests__/helpers/empresaDeTeste.ts`. `apagarEmpresaDeTeste` apaga toda tabela que tem `company_id`, então ela já limpa `company_counters`.

## Fora desta parte (fica como está)

- **2d2:** IA e RAG, jobs do Bull e tarefas agendadas.
- **2d3:** índices compostos e a retirada do `DEFAULT` de `company_id`.
- **Etapa 6:** a migration que remove `budget_number_seq` e `order_number_seq`.
- O script de limpeza (`scripts/limpar-dados-teste.sh`) continua zerando só as sequências. Ele roda antes da etapa 1 e já rodou.

## Review Focus

1. **Duas gravações ao mesmo tempo na mesma empresa.** Vinte pedidos de número simultâneos recebem vinte números diferentes, sem buraco nem repetição. Teste na Task 1.
2. **Empresa que já tem números.** A empresa de hoje tem orçamentos e OS com números da sequência global. O próximo número sai depois do maior que ela tem, inclusive os apagados (exclusão lógica), e não no 1. Teste na Task 1.
3. **Número gravado por fora do contador.** Um orçamento com número maior que o contador (gravado direto no banco, como fazem os testes) não gera número repetido depois. Teste na Task 1.
4. **Falha depois de tirar o número.** Se a gravação do orçamento, da OS ou do cliente falhar, a transação desfaz também o contador, e o número não se perde. Teste na Task 2, com o cliente (telefone repetido).
5. **`down` da migration.** Ela volta os únicos antigos e apaga a tabela, sem erro, enquanto os códigos de cliente não se repetem entre empresas. Teste na Task 1.

---

### Task 1: Contador por empresa e números únicos no banco

**Files:**
- Create: `backend/src/database/migrations/20261230_company_counters_e_numeros_por_empresa.ts`
- Create: `backend/src/shared/contadores.ts`
- Test: `backend/src/shared/__tests__/contadores.test.ts`

**Interfaces:**
- Consumes: `currentCompanyId()`, `runAsCompany`, `criarEmpresaDeTeste`, `apagarEmpresaDeTeste`.
- Produces:
  - `export type Contador = 'budget' | 'order' | 'client_code';`
  - `export async function proximoNumero(nome: Contador, conn: Knex | Knex.Transaction = db): Promise<number>`. A empresa vem de `currentCompanyId()`. Lança `Não foi possível obter o número do orçamento.`, `Não foi possível obter o número da OS.` ou `Não foi possível obter o código do cliente.` quando o banco não devolve um inteiro.

- [ ] **Step 1: Escrever os testes** (`contadores.test.ts`, banco real)

Empresas A e B novas em `beforeAll`, apagadas em `afterAll`. Cada teste roda com `runAsCompany`.
- `'cada empresa conta do 1'`:
  - em A, `proximoNumero('budget')` → 1, depois → 2;
  - em B, `proximoNumero('budget')` → 1;
  - em A, `proximoNumero('order')` → 1 e `proximoNumero('client_code')` → 1. Cada nome tem o seu contador.
- `'continua depois do maior número que a empresa já tem'`:
  - empresa C nova com um cliente de `code` 7 e um orçamento de `number` 41 com `deleted_at` preenchido;
  - `proximoNumero('budget')` → 42 e `proximoNumero('client_code')` → 8.
- `'número gravado por fora não se repete'`:
  - em A (contador de `budget` já em 2), grave direto um orçamento com `number` 10;
  - `proximoNumero('budget')` → 11.
- `'vinte pedidos ao mesmo tempo dão vinte números diferentes'`:
  - empresa D nova;
  - `Promise.all` de 20 `db.transaction((trx) => proximoNumero('order', trx))`;
  - os números, ordenados, são exatamente 1 a 20.
- `'transação desfeita não gasta o número'`:
  - em B, dentro de `db.transaction`, `proximoNumero('order', trx)` → 1 e depois lança um erro;
  - fora dela, `proximoNumero('order')` → 1 de novo.
- `'sem empresa no contexto, falha'`: fora de `runAsCompany`, `proximoNumero('budget')` rejeita com "Requisição sem empresa no contexto".
- `'o banco recusa número repetido na mesma empresa'`:
  - dois orçamentos de A com o mesmo `number` → o segundo `insert` falha com código `23505`;
  - o mesmo `number` em A e em B passa;
  - o mesmo vale para duas OS de A com o mesmo `number` e para dois clientes de A com o mesmo `code`;
  - dois clientes com o mesmo `code` em A e em B passam.
- `'a migration volta e vai de novo'`:
  - `db.migrate.down()` (desfaz só esta, que é a última) e depois `db.migrate.latest()`;
  - depois do `down`, `company_counters` não existe e `clients_code_unique` existe de novo;
  - depois do `latest`, os dois únicos novos existem.
  - Rode este teste antes de criar dados de C e D, ou apague antes os clientes de A e B, que repetem `code` entre empresas. Sem isso, o `down` falha (ver a nota do Step 3).

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/shared/__tests__/contadores.test.ts`
Expected: FAIL, porque o módulo `../contadores` não existe.

- [ ] **Step 3: Implementar**

Migration `20261230_company_counters_e_numeros_por_empresa.ts`:
- `up`:
  - `company_counters`:
    - `company_id uuid not null references companies(id) on delete cascade`;
    - `name varchar(30) not null`, com `CHECK (name IN ('budget','order','client_code'))`;
    - `value integer not null`;
    - `created_at` e `updated_at` com `now()`;
    - chave primária `(company_id, name)`;
    - sem `DEFAULT` em `company_id`;
    - nenhuma linha inicial: a função começa do maior número existente;
  - `budgets`: único `budgets_company_number_unique (company_id, number)`;
  - `work_orders`: único `work_orders_company_number_unique (company_id, number)`;
  - `clients`: troca `clients_code_unique (code)` por `clients_company_code_unique (company_id, code)`.
- `down`: desfaz na ordem contrária. Comentário: o `down` volta o código do cliente a ser único no sistema todo, e só funciona enquanto nenhum código se repete entre empresas. Hoje só existe a empresa modelo.

`proximoNumero`, em `shared/contadores.ts`:
- Mapa fixo de onde sai o maior número: `budget` → `budgets.number`, `order` → `work_orders.number`, `client_code` → `clients.code`. Os nomes de tabela vêm só deste mapa, nunca de fora.
- Uma consulta só, com `conn.raw`:
  ```sql
  INSERT INTO company_counters (company_id, name, value)
  VALUES (?, ?, (SELECT COALESCE(MAX(<coluna>), 0) + 1 FROM <tabela> WHERE company_id = ?))
  ON CONFLICT (company_id, name)
  DO UPDATE SET value = GREATEST(company_counters.value + 1, EXCLUDED.value), updated_at = now()
  RETURNING value
  ```
- `MAX` sem filtro de `deleted_at`: número de orçamento apagado não volta.
- Devolve `Number(rows[0].value)`. Se não for um inteiro, lança a mensagem do nome (Interfaces).

- [ ] **Step 4: Rodar e ver passar**

Run: `npx jest --runInBand src/shared/__tests__/contadores.test.ts`
Expected: todos passando.

- [ ] **Step 5: Commit**

```bash
git add backend/src/database/migrations/20261230_company_counters_e_numeros_por_empresa.ts backend/src/shared/contadores.ts backend/src/shared/__tests__/contadores.test.ts
git commit -m "feat(numeracao): contador por empresa e números únicos por empresa"
```

---

### Task 2: Orçamento, OS e cliente usam o contador; suíte, README e PR

**Files:**
- Modify: `backend/src/modules/budgets/budgets.service.ts` (`saveBudgetTransaction`)
- Modify: `backend/src/modules/orders/orders.service.ts` (`createOrderFromBudget`)
- Modify: `backend/src/modules/clients/clients.service.ts` (`createClient`)
- Modify (testes): `backend/src/modules/orders/__tests__/orders.service.test.ts` e os testes de serviço que quebrarem pelo mesmo motivo
- Test: `backend/src/__tests__/integration/numeracaoPorEmpresa.test.ts`
- Modify: `README.md` (números dos testes)

**Interfaces:**
- Consumes: `proximoNumero(nome, conn)` da Task 1.
- Produces: nada novo.

- [ ] **Step 1: Escrever os testes** (`numeracaoPorEmpresa.test.ts`)

Empresas A e B novas. Cada uma ganha um `glass_prices` (`category: 'TEMPERADO'`, `thickness_mm: 8`, preços > 0), para o `/api/budgets/parse` achar o vidro sem IA.
- `'A e B contam do 1 pela API'`:
  - `POST /api/clients` em A e em B (`name`, `phone` único) → 201, os dois com `code` 1;
  - `POST /api/budgets/parse` (`client_id` do cliente da própria empresa, `text: 'janela 100x120 vidro temperado 8mm'`) em A e em B → 200, os dois com `budget.number` 1;
  - um segundo orçamento em A → `number` 2;
  - `POST /api/budgets/:id/approve` no primeiro orçamento de A e no de B → os dois com OS de `number` 1. Leia em `work_orders` pelo `budget_id`.
  - Se `approve` não gerar a OS, use `POST /api/orders` com `{ budgetId }`, como faz `ordersController.create`.
- `'cliente que falha não gasta o código'`:
  - em A, um `POST /api/clients` com o telefone do primeiro cliente → 400 ou 409, como hoje;
  - o cliente seguinte de A recebe `code` 2.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/__tests__/integration/numeracaoPorEmpresa.test.ts`
Expected: FAIL. Os números de B saem da sequência global, e o `code` vem do maior do sistema todo.

- [ ] **Step 3: Implementar**

- `budgets.service.ts`: no lugar do `nextval('budget_number_seq')`, use `proximoNumero('budget', trx)`.
- `orders.service.ts`:
  - no lugar do `nextval('order_number_seq')` e do `MAX` de reserva, use `proximoNumero('order', trx)`;
  - tire o comentário "Número da OS continua global até os contadores por empresa (2d)".
- `clients.service.ts`, em `createClient`:
  - o código e as gravações do cliente e do consentimento passam a rodar numa transação só (`db.transaction`), com `proximoNumero('client_code', trx)`;
  - tire o `MAX` global e o comentário que cita a etapa 2d;
  - a checagem de telefone e a reativação de cliente apagado continuam como estão.
- `orders.service.test.ts`:
  - o simulado `raw` passa a devolver `{ rows: [{ value: '1001' }] }`, e `{ rows: [{ value: 'INVALID_NUMBER' }] }` no teste do erro;
  - o teste continua esperando "Não foi possível obter o número da OS".
  - Outros testes de serviço que quebrarem só pela forma do simulado seguem a mesma regra: ajuste o simulado e mantenha o resultado esperado. Cada ajuste vai para o ledger.

- [ ] **Step 4: Rodar e ver passar; suíte inteira**

Run, nesta ordem:
- `npx jest --runInBand src/__tests__/integration/numeracaoPorEmpresa.test.ts src/shared/__tests__/contadores.test.ts src/modules/budgets src/modules/orders src/modules/clients src/__tests__/integration/budgetFlow.test.ts`;
- `npx jest --runInBand > <workspace>/jest-2d1.log 2>&1; grep -E "^Tests:|^Test Suites:|^FAIL" <workspace>/jest-2d1.log`, em segundo plano, porque leva cerca de 13 min;
- `npx tsc --noEmit -p tsconfig.json`;
- `npx eslint .`;
- no frontend, `npm test` e `npm run build`. Esta parte não mexe no frontend, mas a suíte é o contrato.

Expected:
- tudo passando;
- `tsc` sem erro;
- `eslint` sem erro e com no máximo 59 avisos.

Se algum teste antigo falhar com `23505` por gravar um número repetido de propósito, a correção é no teste (número único), não no índice. Cada caso vai para o ledger.

- [ ] **Step 5: Commit, README, push e PR**

No README, atualize o número de testes do backend com o da última execução.

```bash
git add backend/src/modules/budgets backend/src/modules/orders backend/src/modules/clients backend/src/__tests__/integration/numeracaoPorEmpresa.test.ts README.md
git commit -m "feat(numeracao): orçamento, OS e cliente numerados por empresa"
```

O PR leva os números de testes que rodaram de verdade e os passos da VPS. **Esta parte tem migração**, então o backup vem antes. É o mesmo bloco do PR da 2b:

```bash
cd /root/vidracaria-app
git pull
docker compose build backend frontend
B=/root/backups-manuais/antes-etapa2d1-$(date +%Y%m%d_%H%M%S).dump
docker exec vidracaria-db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$B" && chmod 600 "$B"
docker exec -i vidracaria-db pg_restore -f /dev/null < "$B" && echo "backup inteiro"
docker compose --profile tools run --rm migrate
docker compose up -d backend frontend
docker compose ps
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health
```

Push e PR vão direto, sem pedir. Espere a CI. Não junte o PR.
