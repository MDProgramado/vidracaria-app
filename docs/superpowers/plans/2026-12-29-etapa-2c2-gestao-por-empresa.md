# Etapa 2c2 — Gestão por empresa: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer equipe, usuários, auditoria, LGPD e fiscal lerem e gravarem só na empresa de quem está logado. Uma empresa não vê, não muda e não apaga o que é da outra, e não aponta para um membro, usuário, cliente ou OS da outra.

**Architecture:** Mesmo padrão da 2b e da 2c1:
- leituras, edições e exclusões usam `scoped(tabela)` ou `scoped(tabela, trx)`;
- inserções usam `withCompany(linha)`;
- todo id que vem do corpo da requisição é conferido na empresa antes de gravar. Esta é a lição da revisão da 2c1. O conferidor novo de membros da equipe fica em `shared/vinculosDaEmpresa.ts`.

O pedido público de LGPD (sem login) grava na empresa do próprio cliente.

**Tech Stack:** Express, Knex/Postgres 16, Jest com banco real e supertest.

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md`. Seções usadas: 7.2 (marca em cada dado), 7.3 (campos únicos), 7.5 (filtro no código, pedido público de LGPD), 9 (testes de isolamento) e 10 (etapa 2). A divisão da etapa 2 está em `docs/superpowers/plans/2026-12-28-etapa-2c1-operacao-por-empresa.md`.

## Global Constraints

- "Toda inserção grava `company_id` do contexto. Consultas de serviços continuam claras sobre a empresa" (7.5).
- "Para cada rota de lista, detalhe, edição e exclusão, B não vê, não edita e não apaga o que é de A (404, não 403, para não revelar que o id existe)" (9).
- "`users.email` continua único no sistema todo. É pelo e-mail que o login sabe a empresa" (7.3).
- "`audit_logs.company_id` aceita nulo só para ações da plataforma que não são de empresa nenhuma" (7.2). Nesta parte, toda auditoria é de uma empresa.
- Para quem usa uma empresa ativa, nada muda: mesmas telas, mesmas respostas (7.8). A exceção é o 404 no lugar de 400 ou 500 quando o id não é da empresa.
- A suíte de hoje continua passando: backend 84 suítes / 729 testes, frontend 5 arquivos / 41 testes. Não se apaga teste nem se afrouxa regra.
- `currentCompanyId()` fora de uma requisição continua falhando com "Requisição sem empresa no contexto".
- Português simples em mensagens, comentários e PR.

## Helpers que já existem

- `scoped(tabela, conn = db)` e `withCompany(linha | linhas)`, em `backend/src/shared/companyScope.ts`.
- `conferirVinculo(budgetId?, orderId?)`, em `backend/src/shared/vinculosDaEmpresa.ts`. Lança "Orçamento não encontrado." ou "Ordem de serviço não encontrada.".
- `runAsCompany(companyId, fn)` e `currentCompanyId()`, em `backend/src/shared/companyContext.ts`.
- `criarEmpresaDeTeste(nome)` → `{ companyId, userId, token }` (usuário ADMIN), `apagarEmpresaDeTeste(id)` e `itNaEmpresa(nome, fn, companyId = empresa modelo)`, em `backend/src/__tests__/helpers/empresaDeTeste.ts`.
- Testes de isolamento: `beforeAll`/`afterAll` dentro do `describe`.

## Testes de serviço que chamam funções direto

Mesma regra da 2c1:
- troque `it(` por `itNaEmpresa(` nos testes que chamam uma função que agora usa `scoped`/`withCompany`;
- se o banco simulado não tem a forma que `scoped` usa, ajuste o simulado sem mudar o resultado esperado;
- se um teste de controller espera 400 para um erro "não encontrado", ele passa a esperar 404. É uma mudança pedida pela seção 9, não um afrouxamento, e vai para o ledger.

## Fora desta parte (fica como está)

- **2d:**
  - IA e RAG (`shared/rag.service.ts`, `aiLearning.service.ts`, `aiParser.service.ts`, `ai.controller.ts`);
  - jobs do Bull e tarefas agendadas;
  - `order_number_seq` e código de cliente;
  - índices compostos e a retirada do `DEFAULT` de `company_id`.
- **Etapa 3:** as funções de login sem empresa (`auth.service.ts` busca o usuário por e-mail e por id no sistema todo, de propósito).
- **Etapa 4:**
  - certificado fiscal em pasta privada (hoje vai para `uploads` pelo `storage.saveFile`);
  - link público de LGPD por empresa (`/privacidade/<id>`);
  - backup e saúde (`backup.service.ts` lê `audit_logs` do banco todo).
- **Etapa 6:** o usuário oculto de suporte e a auditoria completa durante o suporte.
- **Observado e não mexido:** `/api/team` não pede papel (qualquer usuário logado da empresa edita a equipe), e a rota de auditoria aceita `authorize(['admin'])` em minúsculas (o `authorize` compara sem caixa). Nenhum dos dois cruza empresas.

## Review Focus

1. **Configuração fiscal de outra empresa.** `getFiscalConfig` faz `db('fiscal_config').first()` sem filtro. Com duas empresas, B leria a configuração de A, com o caminho do certificado e a senha. Também validaria o botão "Emitir nota" com os dados de A. B vê só a própria configuração. Teste na Task 4.
2. **Pedido público de LGPD sem login.** `POST /api/gdpr/request-deletion` não tem empresa no contexto. O pedido precisa nascer na empresa do cliente, não na empresa modelo pelo `DEFAULT`. Se não for assim, o ADMIN de A nunca vê o pedido. Teste na Task 3.
3. **Auditoria gravada depois da resposta.** O `auditMiddleware` grava dentro do `res.json`, sem esperar (`fire and forget`). O registro precisa sair com a empresa da requisição, e o ADMIN de B não pode ver o registro de A em `GET /api/audit`. Teste na Task 2.
4. **B aponta para um membro da equipe de A.** São os campos `team_member_id` do usuário, `team_member_ids` da agenda e da visita, e `measurer_id` da medição. A resposta é 404 e nada é gravado: nem usuário, nem evento, nem medição, nem foto. Teste na Task 1.
5. **E-mail único no sistema todo.** B cadastrando um usuário com o e-mail de um usuário de A recebe 409 ("E-mail já está em uso"), como a seção 7.3 propõe. Mesmo assim, a lista e o detalhe de usuários de B nunca mostram o usuário de A. Teste na Task 1.

---

### Task 1: Equipe e usuários; membros do corpo conferidos

**Files:**
- Modify: `backend/src/shared/vinculosDaEmpresa.ts`
- Modify: `backend/src/modules/team/team.service.ts`, `team.controller.ts`
- Modify: `backend/src/modules/users/users.service.ts`, `users.controller.ts`
- Modify: `backend/src/modules/schedule/schedule.service.ts`, `schedule.controller.ts`
- Modify: `backend/src/modules/visits/visits.service.ts`, `visits.controller.ts`
- Modify (testes): `backend/src/modules/team/__tests__/*`, `backend/src/modules/users/__tests__/*`, e os testes de agenda e visitas que quebrarem por chamada a mais no banco simulado
- Test: `backend/src/__tests__/integration/isolamentoEquipe.test.ts`

**Interfaces:**
- Consumes: `scoped`, `withCompany`, `conferirVinculo`.
- Produces: `conferirMembros(ids: Array<string | null | undefined>): Promise<void>` em `shared/vinculosDaEmpresa.ts`.
  - ignora valores vazios;
  - confere todos os ids distintos com uma consulta só (`scoped('team_members').whereIn('id', ids)`);
  - lança `new Error('Membro da equipe não encontrado.')` se algum faltar.

- [ ] **Step 1: Escrever os testes** (`isolamentoEquipe.test.ts`)

Empresas A e B novas. A tem:
- um membro da equipe `mA` (nome "Membro da Equipe A");
- um usuário `uA` com e-mail único da execução (ex.: `usuario-a-${Date.now()}@teste.local`);
- um orçamento `oA` em `AGUARDANDO_MEDICAO`.

B tem um orçamento próprio `oB` em `AGUARDANDO_MEDICAO`. Os testes:
- `'A vê a própria equipe e os próprios usuários'`:
  - com o token de A, `GET /api/team` contém `mA`;
  - `GET /api/users` contém `uA`.
- `'B não vê, não edita e não apaga a equipe de A'`, com o token de B:
  - `GET /api/team` e `GET /api/team?include_inactive=true` não contêm `mA`;
  - `PUT /api/team/:mA` → 404;
  - `DELETE /api/team/:mA` → 404;
  - no banco, `mA` continua com o nome e com `is_active = true`.
- `'B não vê, não edita e não apaga os usuários de A'`, com o token de B:
  - `GET /api/users` não contém `uA`;
  - `GET /api/users/:uA` → 404;
  - `PUT /api/users/:uA` (`{ name: 'Invasor' }`) → 404;
  - `DELETE /api/users/:uA` → 404;
  - no banco, `uA` continua com o nome e com `deleted_at` nulo.
- `'B não liga nada a um membro de A'`, com o token de B:
  - `POST /api/users` com `team_member_id = mA` → 404, e nenhum usuário com esse e-mail no banco;
  - `PUT /api/users/:B.userId` com `team_member_id = mA` → 404;
  - `POST /api/schedule` (`VISIT`, `budget_id = oB`, `team_member_ids: [mA]`) → 404;
  - `POST /api/visits/schedule` (`VISITA_TECNICA`, `budget_id = oB`, `team_member_ids: [mA]`) → 404;
  - `POST /api/visits/:oB/measure` com `measurer_id = mA` e uma foto de 1 MB (como em `isolamentoAgenda`) → 404;
  - no banco: nenhum `schedule_events` de B com `mA` em `team_member_ids` e nenhuma `measurements` de `oB`.
- `'e-mail continua único no sistema todo'`:
  - B faz `POST /api/users` com o e-mail de `uA` → 409;
  - `GET /api/users` de B continua sem `uA`.
- `'o que B cria fica em B'`:
  - B faz `POST /api/team` e `POST /api/users`, sem `team_member_id`;
  - as duas linhas no banco têm `company_id = B.companyId`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest --runInBand src/__tests__/integration/isolamentoEquipe.test.ts`
Expected: FAIL. B vê `mA` e `uA`, e as edições de B dão 200 ou 400.

- [ ] **Step 3: Implementar**

- `conferirMembros` como no bloco de Interfaces.
- `team.service.ts`:
  - `scoped('team_members')` em lista, edição e exclusão;
  - `create` grava com `withCompany(validated)`.
  - `team.controller.ts`: `update` responde 404 para "Membro da equipe não encontrado", e o resto continua 400.
- `users.service.ts`:
  - `scoped('users')` em `getAll`, `getById`, `update` e `delete`;
  - a checagem de e-mail repetido continua em `db('users')`, no sistema todo, com um comentário citando a seção 7.3;
  - `create` grava com `withCompany(...)`;
  - `create` e `update` chamam `conferirMembros([team_member_id])` antes de gravar.
  - `users.controller.ts`: "Usuário não encontrado" e "Membro da equipe não encontrado" → 404, em `update` e `delete`.
- `schedule.service.ts`: `createEvent` e `updateEvent` chamam `conferirMembros(validated.team_member_ids ?? [])` depois de `conferirVinculo`. O `statusDoErro` do controller passa a incluir `Membro da equipe`.
- `visits.service.ts`:
  - `scheduleVisit` confere `team_member_ids`;
  - `measure` confere `measurer_id`.
  - `visits.controller.ts`: o `measure` confere `measurer_id` junto com o orçamento, **antes** de processar as fotos, e o `statusDoErro` inclui `Membro da equipe`.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx jest --runInBand src/__tests__/integration/isolamentoEquipe.test.ts src/__tests__/integration/isolamentoAgenda.test.ts src/modules/team src/modules/users src/modules/schedule src/modules/visits src/__tests__/integration/controllers/scheduleControllers.test.ts src/__tests__/integration/rotasComLogin.test.ts`
Expected: tudo passando.

- [ ] **Step 5: Commit**

```bash
git add backend/src/shared/vinculosDaEmpresa.ts backend/src/modules/team backend/src/modules/users backend/src/modules/schedule backend/src/modules/visits backend/src/__tests__/integration/isolamentoEquipe.test.ts
git commit -m "feat(equipe): equipe e usuários por empresa"
```

---

### Task 2: Auditoria

**Files:**
- Modify: `backend/src/middleware/audit.ts`
- Modify: `backend/src/modules/audit/audit.service.ts`
- Modify (testes): `backend/src/modules/audit/__tests__/audit.service.test.ts`, `backend/src/middleware/__tests__/*` se algum testar o `auditMiddleware`
- Test: `backend/src/__tests__/integration/isolamentoAuditoria.test.ts`

**Interfaces:**
- Consumes: `scoped`, `withCompany`.
- Produces: nada novo. A Task 3 grava auditoria com `withCompany` direto na transação.

- [ ] **Step 1: Escrever os testes** (`isolamentoAuditoria.test.ts`)

Empresas A e B novas. A tem um preço de vidro `gA`, gravado direto no banco com `company_id = A`. A rota `PUT /api/config/glass-prices/:id` passa pelo `auditMiddleware('glass-prices', 'glass_prices')`.

Como o registro é gravado sem esperar, use um helper `esperarAuditoria(entityId)`: ele consulta `audit_logs` até 20 vezes, com 100 ms entre as tentativas, e devolve a linha.
- `'a auditoria de A nasce em A e só A vê'`:
  - com o token de A, `PUT /api/config/glass-prices/:gA` com um preço novo → 200;
  - `esperarAuditoria(gA)` tem `company_id = A.companyId` e `user_id = A.userId`;
  - `GET /api/audit` com o token de A contém o registro;
  - `GET /api/audit` com o token de B não contém nenhuma linha com `entity_id = gA`.
- `'B mexendo no que é de A não gera auditoria'`:
  - com o token de B, `PUT /api/config/glass-prices/:gA` → 404;
  - depois de 500 ms, `audit_logs` tem só a linha do teste anterior para `gA`.
- `'filtros da auditoria não atravessam empresa'`: `GET /api/audit?user_id=<A.userId>` com o token de B → `[]`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/__tests__/integration/isolamentoAuditoria.test.ts`
Expected: FAIL. O registro nasce na empresa modelo e B vê o registro de A.

- [ ] **Step 3: Implementar**

- `middleware/audit.ts`:
  - o registro antigo é lido com `scoped(tableName)`;
  - a inserção usa `withCompany({...})`.
  - `withCompany` roda **antes** do `res.json` responder, ainda dentro da requisição. Se lançar, o `catch` registra no log e a resposta segue. A auditoria não pode derrubar a rota.
- `audit.service.ts`:
  - `getLogs` usa `scoped('audit_logs')`;
  - `logChange` grava com `withCompany`, dentro do mesmo `try`. Hoje ninguém chama `logChange`; ele continua sem chamadas.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx jest --runInBand src/__tests__/integration/isolamentoAuditoria.test.ts src/modules/audit src/middleware src/__tests__/integration/controllers/configControllers.test.ts`
Expected: tudo passando. Se `configControllers.test.ts` não existir, rode `src/__tests__/integration/controllers`.

- [ ] **Step 5: Commit**

```bash
git add backend/src/middleware/audit.ts backend/src/modules/audit backend/src/__tests__/integration/isolamentoAuditoria.test.ts
git commit -m "feat(auditoria): auditoria por empresa"
```

---

### Task 3: LGPD

**Files:**
- Modify: `backend/src/modules/gdpr/gdpr.service.ts`, `gdpr.controller.ts`
- Modify (testes): `backend/src/modules/gdpr/__tests__/*`, `backend/src/__tests__/integration/controllers/gdprControllers.test.ts`
- Test: `backend/src/__tests__/integration/isolamentoLgpd.test.ts`

**Interfaces:**
- Consumes: `scoped`, `withCompany`.
- Produces: nada novo.

- [ ] **Step 1: Escrever os testes** (`isolamentoLgpd.test.ts`)

Empresas A e B novas. A tem:
- o cliente `cA` ("Cliente LGPD A", telefone único);
- um contato de `cA`;
- um pedido `rA` (`PENDING`) para `cA`.
- `'B não vê nem resolve os pedidos de A'`, com o token de B:
  - `GET /api/gdpr/requests` não contém `rA`;
  - `POST /api/gdpr/process/:rA` → 404;
  - `POST /api/gdpr/process-deletion/:rA` → 404;
  - `POST /api/gdpr/reject/:rA` → 404;
  - no banco: `rA` continua `PENDING`, `cA` continua com o nome e o telefone, e nenhum `audit_logs` com `entity_id = cA` ou `rA`.
- `'pedido público nasce na empresa do cliente'`:
  - `POST /api/gdpr/request-deletion` sem token, com `{ clientId: cA }` → 201;
  - a linha nova em `gdpr_requests` tem `company_id = A.companyId`, e não a empresa modelo;
  - `GET /api/gdpr/requests` com o token de A contém o pedido; com o token de B, não.
- `'A resolve o próprio pedido e a auditoria fica em A'`:
  - com o token de A, `POST /api/gdpr/process/:rA` → 200;
  - `cA` fica com o nome "Cliente Anonimizado";
  - o `audit_logs` `GDPR_DELETION_PROCESSED` de `cA` tem `company_id = A.companyId`;
  - `rA` fica com `processed_by = A.userId`.
- `'rejeitar grava auditoria em A'`:
  - cria um pedido `rA2` de `cA`;
  - A faz `POST /api/gdpr/reject/:rA2` → 200;
  - o `audit_logs` `GDPR_DELETION_REJECTED` tem `company_id = A.companyId`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/__tests__/integration/isolamentoLgpd.test.ts`
Expected: FAIL. B vê `rA`, e o pedido público nasce na empresa modelo.

- [ ] **Step 3: Implementar**

- `requestDeletion(clientId)`:
  - é o único ponto sem login. Busca o cliente com `db('clients')` no sistema todo, como hoje. O id é um UUID, que ninguém adivinha;
  - grava o pedido com `company_id: client.company_id`, explícito e sem `withCompany`;
  - leva um comentário citando a etapa 4 (o link público por empresa).
- `getRequests`: `scoped('gdpr_requests')` com o `join` de `clients`.
- `processDeletion` e `rejectDeletion`:
  - leem o pedido e o cliente com `scoped`;
  - na transação, todas as tabelas usam `scoped(tabela, trx)`;
  - o `audit_logs` grava com `withCompany`.
- `gdpr.controller.ts`: `Solicitação GDPR não encontrada` e `Cliente não encontrado` → 404 em `processDeletion` e `rejectDeletion`. Na `requestDeletion` pública, `Cliente não encontrado` continua 400, como hoje: para quem não tem login, não se diz se o id existe.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx jest --runInBand src/__tests__/integration/isolamentoLgpd.test.ts src/modules/gdpr src/__tests__/integration/controllers/gdprControllers.test.ts`
Expected: tudo passando.

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/gdpr backend/src/__tests__/integration/isolamentoLgpd.test.ts backend/src/__tests__/integration/controllers/gdprControllers.test.ts
git commit -m "feat(lgpd): pedidos de LGPD por empresa"
```

---

### Task 4: Fiscal; suíte, README e PR

**Files:**
- Modify: `backend/src/modules/fiscal/fiscal.service.ts`, `fiscal.controller.ts`
- Modify (testes): `backend/src/modules/fiscal/__tests__/fiscal.service.test.ts`
- Test: `backend/src/__tests__/integration/isolamentoFiscal.test.ts`
- Modify: `README.md` (números dos testes)

**Interfaces:**
- Consumes: `scoped`, `withCompany`, Tasks 1 a 3.
- Produces: nada novo.

- [ ] **Step 1: Escrever os testes** (`isolamentoFiscal.test.ts`)

Empresas A e B novas. A tem:
- `company_settings` com CNPJ;
- `fiscal_config` completa, com `natureza_operacao = 'Venda da Empresa A'` e `certificado_digital_path = 'certs/a.pfx'`;
- um cliente com CPF;
- um orçamento;
- uma OS `osA`;
- uma nota `nA` (`PENDENTE`) da `osA`.

Os testes:
- `'A vê a própria configuração e as próprias notas'`, com o token de A:
  - `GET /api/fiscal/config` tem `config.natureza_operacao = 'Venda da Empresa A'` e `validation.isValid = true`;
  - `GET /api/fiscal/invoices` contém `nA`.
- `'B não vê a configuração nem as notas de A'`, com o token de B:
  - `GET /api/fiscal/config` → `config` nulo, sem nada de A no corpo (nem `Venda da Empresa A`, nem `certs/a.pfx`);
  - `GET /api/fiscal/config/validation` → `isValid = false`;
  - `GET /api/fiscal/invoices` não contém `nA`.
- `'B não emite nem cancela nota no que é de A'`, com o token de B:
  - `POST /api/fiscal/invoices` (`{ order_id: osA, invoice_type: 'NFS-e' }`) → 404;
  - `DELETE /api/fiscal/invoices/:nA` → 404;
  - no banco: `nA` continua `PENDENTE` e sem `deleted_at`, e só existe uma nota da `osA`.
- `'configuração de B fica em B'`:
  - com o token de B, `PUT /api/fiscal/config` com os campos obrigatórios → 200;
  - a `fiscal_config` de A não mudou;
  - existe uma `fiscal_config` com `company_id = B.companyId`;
  - `GET /api/fiscal/config` de A continua com `Venda da Empresa A`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/__tests__/integration/isolamentoFiscal.test.ts`
Expected: FAIL. B lê a configuração de A e vê a nota de A.

- [ ] **Step 3: Implementar**

- `fiscal.service.ts`:
  - `fiscal_config`, `fiscal_invoices`, `work_orders` e `company_settings` com `scoped` em todas as leituras e edições;
  - as inserções de `fiscal_config` e `fiscal_invoices` com `withCompany`;
  - o `company_settings_id` da configuração nova vem de `scoped('company_settings').first('id')`.
- `fiscal.controller.ts`:
  - em `createInvoice`, `Ordem de Serviço não encontrada.` → 404 (hoje cai no 500);
  - em `cancelInvoice`, `Nota fiscal não encontrada.` → 404;
  - os outros erros continuam como estão.

- [ ] **Step 4: Rodar e ver passar; suíte inteira**

Run, nesta ordem:
- `npx jest --runInBand src/__tests__/integration/isolamentoFiscal.test.ts src/modules/fiscal`;
- `npx jest --runInBand > <workspace>/jest-2c2.log 2>&1; grep -E "^Tests:|^Test Suites:|^FAIL" <workspace>/jest-2c2.log`, em segundo plano, porque leva cerca de 13 min;
- `npx tsc --noEmit -p tsconfig.json`;
- `npx eslint .`;
- no frontend, `npm ci`, `npm test` e `npm run build`. Antes do `npm ci`, confira o espaço em disco.

Expected:
- tudo passando;
- `tsc` sem erro;
- `eslint` sem erro e com no máximo 59 avisos.

- [ ] **Step 5: Commit, README, push e PR**

No README, atualize o número de testes do backend com o da última execução.

```bash
git add backend/src/modules/fiscal backend/src/__tests__/integration/isolamentoFiscal.test.ts README.md
git commit -m "feat(fiscal): fiscal por empresa"
```

O PR leva os números de testes que rodaram de verdade e os passos da VPS (esta parte não tem migração):

```bash
cd /root/vidracaria-app
git pull
docker compose build backend frontend
docker compose up -d backend frontend
docker compose ps
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health
```

Antes do push e do PR, peça o ok ao Maicon. Espere a CI. Não junte o PR.
