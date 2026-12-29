# Etapa 2c1 — Operação por empresa: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer notificações, OS e lista de compras, agenda, instalações, medições, financeiro e painel lerem e gravarem só na empresa de quem está logado. Uma empresa não vê, não muda e não apaga o que é da outra.

**Architecture:** Mesmo padrão da 2b. Leituras, edições e exclusões usam `scoped(tabela)` ou `scoped(tabela, trx)`. Inserções usam `withCompany(linha)`. Consultas com `join` filtram a tabela base, porque os registros ligados (orçamento, cliente, OS) são sempre da mesma empresa. O que roda fora de uma requisição (o alerta diário de vencimento) não usa o contexto: recebe a empresa da própria OS.

**Tech Stack:** Express, Knex/Postgres 16, Redis, Jest com banco real e supertest.

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md` (7.5 "Filtro no código também", 9 "Testes de isolamento por módulo", 10 etapa 2). Divisão da etapa 2: `docs/superpowers/plans/2026-12-28-etapa-2a-empresa-no-login.md`. Padrão e helpers: `docs/superpowers/plans/2026-12-28-etapa-2b-clientes-orcamentos-precos.md`.

## Global Constraints

- "Toda inserção grava `company_id` do contexto. Consultas de serviços continuam claras sobre a empresa" (7.5).
- "Para cada rota de lista, detalhe, edição e exclusão, B não vê, não edita e não apaga o que é de A (404, não 403, para não revelar que o id existe)" (9).
- Para quem usa uma empresa ativa, nada muda: mesmas telas, mesmas respostas (7.8).
- A suíte de hoje continua passando: backend 77 suítes / 708 testes, frontend 5 arquivos / 41 testes. Não se apaga teste nem se afrouxa regra.
- `currentCompanyId()` fora de uma requisição continua falhando com "Requisição sem empresa no contexto". Nada de valor padrão silencioso.
- Português simples em mensagens, comentários e PR.

## Helpers que já existem (2b)

- `scoped(tabela, conn = db)` e `withCompany(linha | linhas)` em `backend/src/shared/companyScope.ts`. `scoped` aceita apelido (`'budget_items as bi'`) e filtra `<apelido>.company_id`.
- `runAsCompany(companyId, fn)` em `backend/src/shared/companyContext.ts`.
- `criarEmpresaDeTeste(nome)` → `{ companyId, userId, token }` (usuário ADMIN), `apagarEmpresaDeTeste(id)` e `itNaEmpresa(nome, fn, companyId = empresa modelo)` em `backend/src/__tests__/helpers/empresaDeTeste.ts`.
- Testes de isolamento: `beforeAll`/`afterAll` dentro do `describe` (o `afterAll` do `setup.ts` fecha o banco antes de um `afterAll` na raiz do arquivo).

## Testes que chamam serviços fora de uma requisição

Os testes de serviço destes módulos chamam as funções direto, e muitos usam o banco simulado (`jest.mock('../../../config/database')`). Com `scoped`, eles passam a precisar de empresa no contexto. Regra para todas as tarefas:
- Troque `it(` por `itNaEmpresa(` nos testes que chamam uma função que agora usa `scoped`/`withCompany`.
- Se o teste confere as chamadas do `where` no banco simulado, ele passa a conferir também o filtro de empresa (`'<tabela>.company_id'`, empresa modelo). Fica mais estrito, nunca mais frouxo.
- Se o banco simulado não tem a forma que `scoped` usa (`conn(tabela).where(...)`), ajuste o simulado. Não mude o que o teste espera do resultado.

## Fora desta parte (fica como está)

- **2c2:** equipe (`team_members`), usuários, auditoria (`middleware/audit.ts`, `audit_logs`), LGPD e fiscal. A auditoria continua gravando na empresa modelo pelo `DEFAULT` até lá.
- **2d:** IA e RAG, `order_number_seq` (o número da OS continua global), jobs do Bull e tarefas agendadas com `companyId`. O alerta diário de vencimento continua varrendo todas as empresas. Nesta parte, ele só passa a gravar cada aviso na empresa da OS.

## Review Focus

1. **Painel que esconde erro:** cada função do `dashboard.service.ts` pega o próprio erro e devolve zeros. Se o filtro quebrar, o painel de quem usa o sistema mostra tudo zerado, sem aviso. A vê os próprios números (não zero), e B não vê nada de A. Teste na Task 5.
2. **Alerta de vencimento fora da requisição:** `runDueDateAlerts()` roda pelo `node-cron`, sem contexto. Ele continua rodando sem erro, e o aviso de uma OS de A nasce na empresa A. Teste na Task 4.
3. **B agenda no que é de A:** visita, medição ou instalação com o `budget_id` ou `order_id` de A dá 404, e nada é gravado: nem evento, nem medição, nem foto, nem arquivo. Teste na Task 3.
4. **Histórico do financeiro:** `getHistory` junta 3 consultas (orçamentos, OS e pagamentos) com `UNION ALL`. Cada uma das 3 filtra a empresa. B não vê nenhuma linha de A em nenhuma delas, nem nos relatórios PDF e Excel. Teste na Task 4.
5. **Push entre empresas:** uma notificação de A não é enviada aos aparelhos inscritos por B. Teste na Task 1.

---

### Task 1: Notificações e push por empresa

**Files:**
- Modify: `backend/src/modules/notifications/notifications.service.ts`, `push.service.ts`, `notifications.controller.ts`
- Test: `backend/src/__tests__/integration/isolamentoNotificacoes.test.ts`, `backend/src/modules/notifications/__tests__/notificacaoEmpresa.test.ts`

**Interfaces:**
- Consumes: helpers da 2b.
- Produces:
  - `CreateNotificationDTO` ganha `company_id?: string`.
  - `notificationsService.createNotification(data)` grava `company_id = data.company_id ?? currentCompanyId()`. Fora de uma requisição, quem chama passa `company_id`.
  - `pushService.sendPushToCompany(companyId: string, payload)` substitui `sendPushToAll`. Consulta `push_subscriptions` com `where('company_id', companyId)` explícito, sem contexto.

- [ ] **Step 1: Escrever os testes**

`isolamentoNotificacoes.test.ts`: empresas A e B. Gravar direto no banco uma notificação de A com `user_id` nulo e `read = false`, e uma de B. Com o token de B:
- `'B não vê as notificações de A'`: `GET /api/notifications` não tem a de A. `unread_count` conta só a de B (`1`).
- `'B não marca como lida a notificação de A'`: `PUT /api/notifications/<A>/read` → `404`. Também `PUT /api/notifications/read-all`. Depois, a de A segue com `read = false`.

`notificacaoEmpresa.test.ts` (banco real):
- `'fora de requisição, grava na empresa informada'`: `createNotification({ company_id: A, title: 't', message: 'm' })` sem contexto grava `company_id = A`.
- `'fora de requisição e sem empresa, falha'`: `createNotification({ title: 't', message: 'm' })` sem contexto rejeita com "Requisição sem empresa no contexto".
- `'push só para os aparelhos da empresa'`: com chaves VAPID de teste (como em `push.vapid.test.ts`) e `web-push` simulado, inscrições de A e de B no banco. `sendPushToCompany(A, ...)` chama `sendNotification` só com o `endpoint` de A.

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest --runInBand src/__tests__/integration/isolamentoNotificacoes.test.ts src/modules/notifications`
Expected: FAIL. B vê a notificação de A, e `sendPushToCompany` não existe.

- [ ] **Step 3: Implementar**

- `listNotifications`, `markAsRead` e `markAllAsRead` com `scoped('notifications')`. `markAsRead` sem linha lança "Notificação não encontrada", e o controller responde `404` para essa mensagem.
- `subscribeDevice`: inserção com `withCompany`. Se o `endpoint` já existe (o `endpoint` é único no sistema, 7.3), o update grava também `company_id: currentCompanyId()` e o `user_id` atual, porque o navegador passou a ser de quem entrou nele. `unsubscribeDevice` com `scoped`.
- A limpeza de inscrição vencida (404/410) em `sendPushToCompany` apaga pelo `id`, como hoje.

- [ ] **Step 4: Rodar e ver passar**

Mesmo comando. Expected: PASS. Também `npx jest --runInBand src/modules/notifications src/modules/orders src/modules/finance src/modules/dashboard src/modules/users`, porque eles chamam `createNotification`.

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/notifications backend/src/__tests__/integration/isolamentoNotificacoes.test.ts
git commit -m "feat(notificacoes): notificações e push por empresa"
```

---

### Task 2: OS e lista de compras

**Files:**
- Modify: `backend/src/modules/orders/orders.service.ts`, `orders.controller.ts`
- Modify (testes): `backend/src/modules/orders/__tests__/orders.service.test.ts`, `orders.controller.test.ts` (conforme "Testes que chamam serviços fora de uma requisição")
- Test: `backend/src/__tests__/integration/isolamentoOS.test.ts`

**Interfaces:**
- Consumes: Task 1 (`createNotification` sem `company_id` dentro da requisição).
- Produces: `ordersService.createOrderFromBudget(budgetId, overrideDueDate?)` continua com a mesma assinatura e lança "Orçamento não encontrado" para orçamento de outra empresa.

- [ ] **Step 1: Escrever os testes** (`isolamentoOS.test.ts`)

Gravar direto no banco, na empresa A: cliente, orçamento aprovado `oA`, OS `osA` (com `number` fora da faixa usada, ex.: `995001`), lista de compras e um item `itemA`. E um segundo orçamento de A, `oA2`, em `ENVIADO_AGUARDANDO_APROVACAO`. Com o token de B:
- `'B não vê as OS de A'`: `GET /api/orders` e `GET /api/orders/kanban` sem `osA`. `GET /api/orders/<osA>` → `404`.
- `'B não muda a OS de A'`: `PUT /api/orders/<osA>/status` e `PUT /api/orders/<osA>/due-date` (corpo válido) → `404`. A OS segue com o mesmo status e a mesma data.
- `'B não mexe na lista de compras de A'`: `GET`, `POST` (gerar) e `PUT .../purchase-list/status` em `/api/orders/<osA>/purchase-list` → `404`. `POST .../purchase-list/items` → `404`. `DELETE /api/orders/<osA>/purchase-list/items/<itemA>` → `404`, e `itemA` continua no banco.
- `'B não gera OS do orçamento de A'`: `POST /api/orders` com `budget_id = oA2` → `404`, e nenhuma OS nasce para `oA2`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest --runInBand src/__tests__/integration/isolamentoOS.test.ts`
Expected: FAIL. B vê `osA` e recebe `200`.

- [ ] **Step 3: Implementar**

- Todo `db(...)`/`trx(...)` de `work_orders`, `budgets`, `budget_items`, `glass_prices`, `purchase_lists`, `purchase_items` e `order_events` passa a `scoped`. Nos `join` com `budgets` e `clients`, `scoped('work_orders')` é a base. `getOne`, no controller, também usa `scoped`.
- Inserções com `withCompany`: `work_orders` (no lugar do `company_id: budget.company_id` da 2b), `purchase_lists`, `purchase_items` e `order_events`.
- `removePurchaseItem(itemId)` com `scoped`. Se nada for apagado, lança "Item da lista não encontrado".
- No controller, `statusDoErro(erro, padrao)`: `/^(OS|Orçamento|Lista( de compras)?|Item da lista) não encontrad/` → `404`. Use nos catches das rotas acima. "ANTI-008" e as outras regras de negócio continuam `400`.
- `order_number_seq` fica como está (2d).

- [ ] **Step 4: Rodar e ver passar**

Run: `npx jest --runInBand src/__tests__/integration/isolamentoOS.test.ts src/__tests__/integration/empresaNosRegistrosFilhos.test.ts src/__tests__/integration/budgetFlow.test.ts src/__tests__/integration/controllers/ordersControllers.test.ts src/modules/orders`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/orders backend/src/__tests__/integration/isolamentoOS.test.ts
git commit -m "feat(os): OS e lista de compras por empresa"
```

---

### Task 3: Agenda, instalações e medições

**Files:**
- Modify: `backend/src/modules/schedule/schedule.service.ts`, `schedule.controller.ts`, `backend/src/modules/installs/installs.service.ts`, `installs.controller.ts`, `backend/src/modules/visits/visits.service.ts`, `visits.controller.ts`
- Modify (testes): os testes de serviço e de controller desses três módulos
- Test: `backend/src/__tests__/integration/isolamentoAgenda.test.ts`

**Interfaces:**
- Consumes: Task 2 (OS por empresa).
- Produces: nada novo.

- [ ] **Step 1: Escrever os testes** (`isolamentoAgenda.test.ts`)

Gravar direto no banco, na empresa A: cliente, orçamento `oA` em `AGUARDANDO_MEDICAO`, OS `osA` em `PRONTO_PARA_INSTALACAO` e um evento `eA` na agenda. Com o token de B:
- `'B não vê nem muda a agenda de A'`: `GET /api/schedule` e `GET /api/schedule/pending` sem `eA`, `oA` e `osA`. `PUT /api/schedule/<eA>`, `PUT /api/schedule/<eA>/move` e `DELETE /api/schedule/<eA>` → `404`, e `eA` segue igual.
- `'B não agenda no que é de A'`: `POST /api/schedule` (VISIT com `oA`, INSTALL com `osA`) e `POST /api/visits/schedule` com `oA` → `404`. Nenhum evento novo para `oA` ou `osA`.
- `'B não registra medição nem instalação de A'`: `POST /api/visits/<oA>/measure` e `POST /api/installs/<osA>/complete`, cada um com uma foto de 1 MB (como em `uploadComEmpresa.test.ts`) → `404`. Nada gravado em `measurements`, `install_photos` ou `install_signatures`. `GET /api/visits/budget/<oA>` → `404`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest --runInBand src/__tests__/integration/isolamentoAgenda.test.ts`
Expected: FAIL. B vê `eA` e agenda em `oA`.

- [ ] **Step 3: Implementar**

- **Agenda:** `schedule_events`, `work_orders` e `budgets` com `scoped`, inclusive em `checkConflicts` e `getPendingTasks`. `createEvent` grava com `withCompany` (no lugar do `companyId` herdado da 2b). `updateEvent`, `moveEvent` e `deleteEvent` lançam "Evento não encontrado" quando a linha não é da empresa.
- **Visitas:** `scheduleVisit` confere antes, com `scoped`, o `budget_id` ou `order_id` informado ("Orçamento não encontrado." / "Ordem de serviço não encontrada."), e grava com `withCompany`. `getVisitsByBudget` e `registerMeasurement` conferem o orçamento antes. `measurements` e `measurement_photos` gravam com `withCompany`.
- **Instalações:** `completeInstall` confere a OS com `scoped(…, trx)` antes de gravar e lança "Ordem de serviço não encontrada.". O controller confere a OS antes de salvar os arquivos (como `uploadBasePhoto` na 2b), para não deixar arquivo órfão. `install_photos`, `install_signatures` e `order_events` gravam com `withCompany`.
- **Controllers:** "não encontrad" de evento, orçamento ou OS → `404`. Conflito continua `409`, e as regras "ANTI-0xx" continuam `400`.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx jest --runInBand src/__tests__/integration/isolamentoAgenda.test.ts src/__tests__/integration/empresaNosRegistrosFilhos.test.ts src/__tests__/integration/controllers src/modules/schedule src/modules/visits src/modules/installs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/schedule backend/src/modules/visits backend/src/modules/installs backend/src/__tests__/integration/isolamentoAgenda.test.ts
git commit -m "feat(agenda): agenda, medições e instalações por empresa"
```

---

### Task 4: Financeiro e alerta de vencimento

**Files:**
- Modify: `backend/src/modules/finance/finance.service.ts`, `finance.controller.ts`, `dueDateAlert.service.ts`
- Modify (testes): `backend/src/modules/finance/__tests__/*`
- Test: `backend/src/__tests__/integration/isolamentoFinanceiro.test.ts`, `backend/src/modules/finance/__tests__/alertaVencimentoEmpresa.test.ts`

**Interfaces:**
- Consumes: Task 1 (`createNotification` com `company_id`) e Task 2.
- Produces: nada novo.

- [ ] **Step 1: Escrever os testes**

`isolamentoFinanceiro.test.ts`: na empresa A, gravar um cliente com nome único (`'Cliente Financeiro Só de A'`), um orçamento, uma OS `osA` em `CONCLUIDO_AGUARDANDO_PAGAMENTO` e um pagamento `pA`. Com o token de B:
- `'B não vê o financeiro de A'`: `GET /api/finance/receivable`, `/receivable/summary`, `/paid`, `/overview` e `/history` sem nenhuma linha de A (busca pelo nome e pelos ids). Os totais do resumo de B são `0`.
- `'B não registra pagamento nem cobra a OS de A'`: `POST /api/finance/payments` com `order_id = osA` e `POST /api/finance/send-bill/<osA>` → `404`. Nada novo em `payments` para `osA`.
- `'relatórios de B não trazem A'`: `POST /api/finance/report/excel` e `/report/pdf` → `200`. O texto do Excel (ler a planilha com `exceljs`) não contém o nome do cliente de A.

`alertaVencimentoEmpresa.test.ts` (banco real, sem contexto):
- `'alerta roda fora de requisição e avisa na empresa da OS'`: uma OS de A vencida há 1 dia. `runDueDateAlerts()` resolve sem erro e cria uma notificação com `company_id = A`.
- `'alerta não repete aviso'`: rodar de novo não cria um segundo aviso para a mesma OS.

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest --runInBand src/__tests__/integration/isolamentoFinanceiro.test.ts src/modules/finance/__tests__/alertaVencimentoEmpresa.test.ts`
Expected: FAIL. B vê a OS de A, e o aviso nasce na empresa modelo.

- [ ] **Step 3: Implementar**

- `finance.service.ts`: `work_orders`, `payments`, `budgets`, `order_events`, `install_photos` e `company_settings` com `scoped`. A base de cada `join` é a primeira tabela. Em `getHistory`, as 3 subconsultas do `UNION ALL` usam `scoped`. Pagamento e `order_events` gravam com `withCompany` (no lugar do `order.company_id` da 2b).
- `finance.controller.ts`: o `company_settings` dos relatórios com `scoped`. "Ordem de Serviço não encontrada" e "Ordem de serviço não encontrada" → `404`. O valor acima do saldo e "já está totalmente paga" continuam `400`.
- `dueDateAlert.service.ts`: continua com `db` direto (varre todas as empresas, é tarefa agendada, 2d). A consulta da OS traz `work_orders.company_id`. A checagem "já avisado" filtra também por `company_id` da OS, e `createNotification` recebe `company_id: os.company_id`. Comentário: "Roda fora de requisição: a empresa vem da OS."

- [ ] **Step 4: Rodar e ver passar**

Run: `npx jest --runInBand src/__tests__/integration/isolamentoFinanceiro.test.ts src/__tests__/integration/empresaNosRegistrosFilhos.test.ts src/__tests__/integration/controllers/financeControllers.test.ts src/modules/finance`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add backend/src/modules/finance backend/src/__tests__/integration/isolamentoFinanceiro.test.ts
git commit -m "feat(financeiro): financeiro e alerta de vencimento por empresa"
```

---

### Task 5: Painel e preços; suíte, README e PR

**Files:**
- Modify: `backend/src/modules/dashboard/dashboard.service.ts`, `pricing.service.ts`, `dashboard.controller.ts`
- Modify (testes): `backend/src/modules/dashboard/__tests__/*`
- Test: `backend/src/__tests__/integration/isolamentoPainel.test.ts`
- Modify: `README.md` (números dos testes)

**Interfaces:**
- Consumes: Tasks 1 a 4.
- Produces: nada novo.

- [ ] **Step 1: Escrever os testes** (`isolamentoPainel.test.ts`)

Na empresa A, gravar um orçamento com `total = 12345`, criado hoje e com o status que `getSummary` conta, um item com `product_id` de um modelo de A, e uma OS em aberto. As duas empresas são novas, então nenhuma outra suíte grava nelas, e o cache (chave por empresa, 2b) começa vazio.
- `'A vê os próprios números'`: com o token de A, `GET /api/dashboard/summary?period=7d` tem `faturamento = 12345`. `GET /api/dashboard/frequent-budgets` tem o modelo de A.
- `'B não vê os números de A'`: com o token de B, `summary?period=7d` tem `faturamento = 0`. `top-products?period=7d`, `frequent-budgets`, `pending-payments` e `pricing-insights` não trazem nada de A.
- `'erro no filtro não vira zero calado'`: chamar `dashboardService.getSummary(inicio, fim)` fora de requisição rejeita com "Requisição sem empresa no contexto". O `catch` que devolve zeros não pode engolir esse erro. O controller responde `500`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest --runInBand src/__tests__/integration/isolamentoPainel.test.ts`
Expected: FAIL. B vê o faturamento de A, e a chamada sem contexto devolve zeros.

- [ ] **Step 3: Implementar**

- `dashboard.service.ts`: `budgets` e `budget_items as bi` com `scoped` (o apelido vira o filtro `bi.company_id`). `getPendingPayments` usa o `financeService` da Task 4. Nos `catch` que devolvem zeros, relance o erro quando a mensagem for "Requisição sem empresa no contexto" (o resto continua como está).
- `pricing.service.ts`: `getPricingInsights` com `scoped('budget_items as bi')`. `checkPricingAlerts` roda dentro da requisição (`approve`), então usa `scoped` e grava o aviso pela `createNotification` da Task 1. A checagem de aviso repetido em `notifications` também usa `scoped`.
- O cache do painel já tem a empresa na chave (2b). Nada muda nele.

- [ ] **Step 4: Rodar e ver passar; suíte inteira**

Run: `npx jest --runInBand src/__tests__/integration/isolamentoPainel.test.ts src/__tests__/integration/controllers/dashboardControllers.test.ts src/modules/dashboard`, depois `npx jest --runInBand > <workspace>/jest-2c1.log 2>&1; grep -E "^Tests:|^Test Suites:|^FAIL" <workspace>/jest-2c1.log`. Também `npx tsc --noEmit -p tsconfig.json` e `npx eslint .`. No frontend, `npm test` e `npm run build`.
Expected: tudo passando. `tsc` sem erro. `eslint` sem erro, com avisos no máximo iguais aos do main (59).

- [ ] **Step 5: Commit, README, push e PR**

No README, atualizar o número de testes do backend com o da última execução.

```bash
git add backend/src/modules/dashboard backend/src/__tests__/integration/isolamentoPainel.test.ts README.md
git commit -m "feat(painel): painel e preços por empresa"
git push -u origin feat/etapa-2c1-operacao-por-empresa
```

O PR leva os números de testes que rodaram de verdade e os passos da VPS abaixo. Esperar a CI. Não juntar o PR.

---

## Depois do merge (na VPS, quem roda é o Maicon)

Esta parte não tem migration:
```bash
cd /root/vidracaria-app
git pull
docker compose build backend frontend
docker compose up -d backend frontend
docker compose ps
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health
```

Esperado:
- o `/health` dá `200`;
- OS, agenda, financeiro, painel e notificações aparecem como antes.
