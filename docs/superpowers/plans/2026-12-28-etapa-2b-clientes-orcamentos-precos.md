# Etapa 2b — Clientes, orçamentos e preços por empresa: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer clientes, orçamentos (com itens, imagens, leitura de texto e modelos), preços, parâmetros e dados da empresa lerem e gravarem só na empresa de quem está logado. Uma empresa não vê, não edita e não apaga o que é da outra.

**Architecture:** Um helper `scoped(tabela)` devolve a consulta do Knex já filtrada por `company_id = currentCompanyId()`, e `withCompany(linha)` põe a empresa do contexto em cada inserção. Nos arquivos desta parte, todo acesso a uma tabela com `company_id` passa por esses dois helpers, salvo as exceções listadas. A chave do cache passa a levar a empresa. O telefone do cliente passa a ser único por empresa. Testes de isolamento A/B por rota, com banco real e supertest.

**Tech Stack:** Express, Knex/Postgres 16, Redis (cache), Jest com banco real e supertest.

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md` (7.3 "Campos únicos", 7.5 "Filtro no código também" e "Cache", 7.8, 9 "Testes de isolamento por módulo", 10 etapa 2). Divisão da etapa 2 em 2a–2d: `docs/superpowers/plans/2026-12-28-etapa-2a-empresa-no-login.md`.

## Global Constraints

- "Toda inserção grava `company_id` do contexto. Consultas de serviços continuam claras sobre a empresa" (7.5).
- "Para cada rota de lista, detalhe, edição e exclusão, B não vê, não edita e não apaga o que é de A (404, não 403, para não revelar que o id existe)" (9).
- "`clients.phone` vira único por `(company_id, phone)`" (7.3).
- "A chave do cache passa a incluir o `companyId`: `<prefixo>:<companyId>:<url>`. A invalidação limpa só a empresa que alterou" (7.5).
- "O PDF do orçamento usa os dados da empresa de quem gerou" (7.8).
- Para quem usa uma empresa ativa, nada muda: mesmas telas, mesmas respostas (7.8).
- A suíte de hoje continua passando: backend 70 suítes / 665 testes, frontend 5 arquivos / 41 testes. Não se apaga teste nem se afrouxa regra.
- `currentCompanyId()` fora de uma requisição continua falhando com "Requisição sem empresa no contexto" (etapa 2a). Nada de valor padrão silencioso.
- Português simples em mensagens, comentários e PR.

## Fora desta parte (fica como está)

Estes pontos continuam sem filtro e sem `company_id` na gravação. O `DEFAULT` da etapa 1 grava a empresa modelo. Só a etapa 5 cadastra uma segunda empresa, então nada disso aparece para ninguém até lá.

- `budget_examples` (funções de exemplos em `config.service.ts` e a busca do exemplo em `parseAndCreate`), `ai_learning_logs`, `rag.service.ts`, `aiParser.service.ts`, `aiLearning.service.ts`: são da 2d (IA).
- `budget_number_seq` e o código do cliente (`MAX(code) + 1`, global): são da 2d (contadores, 7.4). O código continua único no sistema todo até lá, e isso não quebra nada.
- `recoverStaleGenerating` (`itemImage.service.ts`) e `jobs/*`: a varredura de imagens presas é de manutenção e vale para todas as empresas. Os jobs ganham `companyId` na 2d. A fila de PDF não recebe trabalho hoje: só existe o processador e a consulta de status.
- `ordersService.createOrderFromBudget`, `pricingService`, `middleware/audit.ts` e `audit_logs`: são da 2c.

## Review Focus

1. **Cliente de A usado por B em outra gravação:** B manda o `client_id` de A ao criar um orçamento, ou o id de A na URL de obra, contato ou anexo. A resposta é 404 e nada é gravado. Testes nas Tasks 2 e 4.
2. **B aprova o orçamento de A:** 404, e nenhuma OS nasce. Hoje `updateStatus` não acusa "não encontrado", e a aprovação seguiria para `createOrderFromBudget`, que ainda não filtra. Teste na Task 4.
3. **Ação em lote com ids misturados:** `POST /budgets/batch-status` com ids de A e de B muda só os de B, e os de A ficam iguais. Teste na Task 4.
4. **Cache das rotas de preço:** A e B pedem `GET /api/config/glass-prices` e cada uma recebe a própria lista. B grava um preço e o cache de A continua valendo. Teste na Task 3.
5. **Telefone repetido entre empresas:** B cadastra um cliente com o telefone de um cliente de A e consegue (201), porque são vidraçarias diferentes. Se esse cliente de A estiver apagado, ele não é "reativado" para B. Teste na Task 2.

---

### Task 1: Helpers de empresa e base dos testes A/B

**Files:**
- Create: `backend/src/shared/companyScope.ts`
- Modify: `backend/src/shared/companyContext.ts` (acrescenta `runAsCompany`)
- Create: `backend/src/__tests__/helpers/empresaDeTeste.ts`
- Test: `backend/src/shared/__tests__/companyScope.test.ts`

**Interfaces:**
- Consumes: `currentCompanyId()` e `asyncContext` (2a), `TEMPLATE_COMPANY_ID` (etapa 1).
- Produces:
  - `scoped(table: string, conn: Knex | Knex.Transaction = db): Knex.QueryBuilder`: `conn(table).where('<nome ou apelido>.company_id', currentCompanyId())`. Aceita `'budgets'` e `'budgets as b'`; no segundo caso, filtra por `b.company_id`.
  - `withCompany<T extends object>(row: T): T & { company_id: string }` e a versão para lista `withCompany<T extends object>(rows: T[]): Array<T & { company_id: string }>` (sobrecarga).
  - `runAsCompany<T>(companyId: string, fn: () => Promise<T>): Promise<T>`, em `companyContext.ts`. Roda `fn` com `companyId` no `asyncContext` e mantém o que já houver no contexto (`requestId`, `userId`).
  - Em `empresaDeTeste.ts`:
    - `criarEmpresaDeTeste(nome: string): Promise<{ companyId: string; userId: string; token: string }>`: cria a empresa e um usuário ADMIN dela (e-mail único por chamada) e assina um access token `{ userId, role: 'ADMIN', teamMemberId: null, companyId }` com `process.env.JWT_SECRET`.
    - `apagarEmpresaDeTeste(companyId: string): Promise<void>`: numa transação, roda `SET LOCAL session_replication_role = replica` (o usuário de teste é superusuário). Depois apaga as linhas com esse `company_id` de toda tabela que tem a coluna (lista lida de `information_schema.columns`) e, por fim, a empresa.
    - `itNaEmpresa(nome: string, fn: () => Promise<unknown>, companyId = TEMPLATE_COMPANY_ID)`: `it(nome, () => runAsCompany(companyId, fn))`.

- [ ] **Step 1: Escrever os testes** (`companyScope.test.ts`, banco real; `beforeAll`/`afterAll` dentro do `describe`, como em `authEmpresa.test.ts`)

- `'scoped filtra pela empresa do contexto'`: inserir um `glass_prices` na empresa A e outro na B. Dentro de `runAsCompany(A)`, `scoped('glass_prices').whereIn('id', [a, b])` devolve só `[a]`.
- `'scoped respeita o apelido da tabela'`: `scoped('glass_prices as g').select('g.id')` devolve só o de A.
- `'scoped usa a transação recebida'`: dentro de `db.transaction(trx => scoped('glass_prices', trx)...)`, inserir com `withCompany` e ler de novo na mesma transação. A linha aparece; depois do `rollback`, ela não existe.
- `'withCompany grava a empresa do contexto, em linha e em lista'`: `withCompany({ x: 1 })` dá `{ x: 1, company_id: A }`; `withCompany([{ x: 1 }, { x: 2 }])` dá os dois com `company_id: A`.
- `'fora de requisição, scoped e withCompany falham com a mensagem clara'`: `expect(() => scoped('clients')).toThrow('Requisição sem empresa no contexto')`, e o mesmo para `withCompany({})`.
- `'runAsCompany põe a empresa no contexto e não vaza para fora'`: dentro, `currentCompanyId() === B`; depois de terminar, `currentCompanyId()` volta a lançar.
- `'criarEmpresaDeTeste e apagarEmpresaDeTeste não deixam sobra'`: criar, gravar um cliente nela com `withCompany`, apagar. Depois, 0 linhas em `companies`, `users` e `clients` com esse id.

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest --runInBand src/shared/__tests__/companyScope.test.ts`
Expected: FAIL com "Cannot find module '../companyScope'".

- [ ] **Step 3: Implementar** os três arquivos conforme as Interfaces.

- [ ] **Step 4: Rodar e ver passar**

Run: o mesmo comando, mais `npx tsc --noEmit`.
Expected: 7 testes passando; `tsc` sem erro.

- [ ] **Step 5: Commit**

```bash
git add backend/src/shared/companyScope.ts backend/src/shared/companyContext.ts backend/src/__tests__/helpers/empresaDeTeste.ts backend/src/shared/__tests__/companyScope.test.ts
git commit -m "feat(empresa): helpers scoped, withCompany e runAsCompany"
```

---

### Task 2: Clientes por empresa

**Files:**
- Modify: `backend/src/modules/clients/clients.service.ts`
- Create: `backend/src/database/migrations/20261229_clients_phone_unique_por_empresa.ts`
- Modify: `backend/src/modules/clients/__tests__/clients.service.test.ts` (só trocar `it(` por `itNaEmpresa(` onde o teste chama o serviço)
- Test: `backend/src/__tests__/integration/isolamentoClientes.test.ts`

**Interfaces:**
- Consumes: `scoped`, `withCompany`, `itNaEmpresa`, `criarEmpresaDeTeste`, `apagarEmpresaDeTeste` (Task 1).
- Produces: nada novo para fora. Rotas iguais, mesmas respostas para quem usa uma empresa só.

- [ ] **Step 1: Escrever os testes** (`isolamentoClientes.test.ts`)

No `beforeAll`: criar as empresas A e B com `criarEmpresaDeTeste`. Por `POST /api/clients` com o token de A, criar o cliente `cA` (telefone `71900000001`) com uma obra, um contato e um anexo. No `afterAll`: `apagarEmpresaDeTeste` das duas. Todas as chamadas abaixo usam o token de B:
- `'lista de B não mostra o cliente de A'`: `GET /api/clients?search=<nome de cA>` → `200`, `data` vazio.
- `'detalhe, edição e exclusão do cliente de A: 404'`: `GET`, `PUT` e `DELETE /api/clients/<cA>` → `404`. Depois, com o token de A, `cA` segue igual e não apagado.
- `'obra e contato no cliente de A: 404 e nada gravado'`: `POST /api/clients/<cA>/worksites` e `/contacts` → `404`. Nenhuma linha nova em `client_worksites` ou `contacts` com `client_id = cA`.
- `'anexos do cliente de A: 404'`: `GET /api/clients/<cA>/attachments` → `404`; `DELETE /api/attachments/<anexo de A>` → `404`, e o anexo segue sem `deleted_at`.
- `'B cadastra cliente com o telefone de um cliente de A'`: `POST /api/clients` com `71900000001` → `201`, com `company_id` de B no banco.
- `'cliente apagado de A não é reativado para B'`: A cria e apaga um cliente com `71900000002`. B cadastra esse telefone → `201` com id novo, e o cliente de A segue apagado e na empresa A.
- `'telefone repetido na mesma empresa continua barrado'`: B cadastra `71900000001` de novo → `400` "Telefone já cadastrado em outro cliente ativo".

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest --runInBand src/__tests__/integration/isolamentoClientes.test.ts`
Expected: FAIL. A lista de B mostra `cA`, o detalhe dá `200`, e o telefone de A dá erro para B.

- [ ] **Step 3: Implementar**

- **Migration:** troca o índice único `clients_phone_unique (phone)` por `clients_company_phone_unique (company_id, phone)`. O `down` faz o contrário. Comentário no arquivo: o `down` falha se o mesmo telefone já existir em duas empresas. Hoje só existe a empresa modelo, então os dados de produção não mudam.
- **`clients.service.ts`:** todo `db('<tabela>')` vira `scoped('<tabela>')` (`clients`, `client_worksites`, `contacts`, `attachments`, e o `work_orders` + `budgets` do `deleteClient`). Toda inserção (`clients`, `consents`, `client_worksites`, `contacts`, `attachments`) passa por `withCompany`. O `max('code')` continua global, por causa da regra de contadores da 2d; use `db` de propósito e diga isso num comentário.
- **Conferir o cliente antes:** `createWorksite`, `createContact` e `getAttachments` conferem antes que o cliente existe na empresa. Se não existir, lançam `"Cliente não encontrado"`, que o `errorHandler` responde com 404.

- [ ] **Step 4: Ajustar os testes de serviço que rodam fora de requisição**

Em `clients.service.test.ts`, os testes que chamam o serviço direto passam a usar `itNaEmpresa(` (empresa modelo). As afirmações não mudam.

- [ ] **Step 5: Rodar e ver passar**

Run: `cd backend && npx knex --knexfile src/knexfile.ts migrate:latest --env test && npx jest --runInBand src/__tests__/integration/isolamentoClientes.test.ts src/modules/clients && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/clients backend/src/database/migrations/20261229_clients_phone_unique_por_empresa.ts backend/src/__tests__/integration/isolamentoClientes.test.ts
git commit -m "feat(clientes): cada empresa vê e grava só os próprios clientes"
```

---

### Task 3: Preços, modelos, parâmetros e dados da empresa; cache por empresa

**Files:**
- Modify: `backend/src/modules/config/config.service.ts` (sem mexer nas funções de `budget_examples`)
- Modify: `backend/src/middleware/cache.ts`
- Modify: `backend/src/modules/config/__tests__/config.service.test.ts` (`itNaEmpresa(` onde chama o serviço)
- Test: `backend/src/__tests__/integration/isolamentoConfig.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces: chave de cache `<prefixo>:<companyId>:<url>`; `invalidateRoute` limpa `<prefixo>:<companyId>:*`. O `atualizarPrecos.ts` continua limpando `<prefixo>:*`, ou seja, todas as empresas, e isso está certo para um script de manutenção.

- [ ] **Step 1: Escrever os testes** (`isolamentoConfig.test.ts`)

Empresas A e B, como na Task 2. Com o token de A, cadastrar um vidro, um acessório, uma mão de obra e um modelo com um item; gravar o parâmetro `margem_padrao` e os dados da empresa (`name: 'Vidraçaria A'`). Com o token de B:
- `it.each(['glass-prices', 'accessories', 'labor-prices', 'templates'])('lista de %s de B não mostra o de A')`: o id de A não aparece.
- `it.each(['glass-prices', 'accessories', 'labor-prices', 'templates'])('edição e exclusão de %s de A: 404')`: `PUT` e `DELETE /api/config/<recurso>/<id de A>` → `404`. O registro de A segue igual.
- `'dados da empresa: B não vê nem altera os de A'`: `GET /api/config/company` de B não traz "Vidraçaria A". `PUT` de B com `name: 'Vidraçaria B'` cria a linha de B. O `GET` de A segue "Vidraçaria A".
- `'parâmetros: B não vê nem altera os de A'`: `GET /api/config/parameters` de B não tem o valor de A. `PUT` de B grava o próprio valor, e o `GET` de A segue com o valor dela.
- `'cache: A e B recebem a própria lista de vidros'`: A pede `GET /api/config/glass-prices` (enche o cache), depois B pede a mesma URL. A lista de B não tem o vidro de A. B cadastra um vidro, e A pede de novo e recebe a lista dela, sem o vidro de B.

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest --runInBand src/__tests__/integration/isolamentoConfig.test.ts`
Expected: FAIL. B vê os registros de A e edita com `200`.

- [ ] **Step 3: Implementar**

- **`config.service.ts`:** `scoped`/`withCompany` em `glass_prices`, `accessories`, `labor_prices`, `product_templates`, `template_items`, `company_settings` e `system_parameters`. `getTemplates` monta os nomes dos itens só com produtos da empresa.
- **Mensagens de "não encontrado":** hoje são em inglês (`"Glass price not found"`, `"Accessory not found"`, `"Labor price not found"`, `"Template not found"`). Com elas, o `errorHandler` dá `400`, porque só reconhece "não encontrado". Elas passam a ser `"Preço de vidro não encontrado"`, `"Acessório não encontrado"`, `"Preço de mão de obra não encontrado"` e `"Modelo não encontrado"`. Todas levam "não encontrado", que é o que dá `404`. Nenhum teste nem o frontend dependem do texto antigo (conferido com grep). A de `budget_examples` fica para a 2d.
- **`company_settings`:** `first()` passa a ser `scoped('company_settings').first()`. Na falta da linha, o `updateCompany` insere com `withCompany`.
- **`system_parameters`:** a busca e o `update` são por `(company_id, key)`, e o `insert` usa `withCompany`.
- **`cache.ts`:** a chave e a invalidação levam `currentCompanyId()`. Se não houver empresa no contexto, o middleware não usa cache e segue com `next()`, sem erro.

- [ ] **Step 4: Ajustar** `config.service.test.ts` com `itNaEmpresa(`. As afirmações não mudam. `examples.test.ts` não muda (exemplos são da 2d).

- [ ] **Step 5: Rodar e ver passar**

Run: `cd backend && npx jest --runInBand src/__tests__/integration/isolamentoConfig.test.ts src/modules/config src/middleware && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/config backend/src/middleware/cache.ts backend/src/__tests__/integration/isolamentoConfig.test.ts
git commit -m "feat(config): preços, modelos, parâmetros e cache por empresa"
```

---

### Task 4: Orçamentos e itens por empresa

**Files:**
- Modify: `backend/src/modules/budgets/budgets.service.ts`, `budgets.controller.ts`, `parser.ts`, `extractors/templateExtractor.ts`, `handlers/GlassItemHandler.ts`, `handlers/AccessoryItemHandler.ts`, `handlers/LaborItemHandler.ts`
- Modify: `backend/src/modules/budgets/__tests__/budgets.service.test.ts`, `parser.test.ts`, `glassMatching.test.ts`, `pricing.handlers.test.ts` (`itNaEmpresa(` onde o teste chega ao banco)
- Test: `backend/src/__tests__/integration/isolamentoOrcamentos.test.ts`

**Interfaces:**
- Consumes: Tasks 1 e 3 (o PDF usa `configService.getCompany()`, que já filtra na Task 3).
- Produces: `budgetService.updateStatus(id, data)` lança `"Orçamento não encontrado"` quando o orçamento não é da empresa, em vez de devolver `undefined`.

- [ ] **Step 1: Escrever os testes** (`isolamentoOrcamentos.test.ts`)

Empresas A e B. No `beforeAll`, gravar direto no banco, com `company_id` de A: um cliente, um orçamento `oA` (status `EM_ELABORACAO`) com um item `iA`. Gravar também um orçamento `oB` de B, com um cliente de B. Com o token de B:
- `'lista e busca de B não mostram o orçamento de A'`: `GET /api/budgets` e `GET /api/budgets?search=<nome do cliente de A>` → sem `oA`.
- `'detalhe, edição, status, exclusão e PDF do orçamento de A: 404'`: `GET`, `PUT`, `PUT /status`, `DELETE`, `GET /pdf` e `GET /pdf/status` em `/api/budgets/<oA>` → `404`. Depois, `oA` segue igual no banco.
- `'edição do item de A: 404'`: `PUT /api/budgets/items/<iA>` e `PUT /api/budget-items/<iA>` → `404`. O item segue igual.
- `'aprovar o orçamento de A: 404 e nenhuma OS'`: `POST /api/budgets/<oA>/approve` → `404`. Nenhuma linha em `work_orders` com `budget_id = oA`, e `oA` segue `EM_ELABORACAO`.
- `'status em lote só muda os de B'`: `POST /api/budgets/batch-status` com `[oA, oB]` → `updated: 1`. `oA` segue `EM_ELABORACAO`.
- `'criar orçamento para o cliente de A: 404 e nada gravado'`: `POST /api/budgets/parse` com `client_id` de A e um texto simples (`'janela 100x120 vidro temperado 8mm'`) → `404`. O total de `budgets` não muda.

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest --runInBand src/__tests__/integration/isolamentoOrcamentos.test.ts`
Expected: FAIL. B vê `oA` na lista e recebe `200` no detalhe. A aprovação cria uma OS.

- [ ] **Step 3: Implementar**

- **`budgets.service.ts`:** `scoped`/`withCompany` em `system_parameters`, `company_settings`, `glass_prices`, `accessories`, `labor_prices`, `product_templates`, `template_items`, `clients`, `budgets`, `budget_items`, `work_orders`, `payments` e `schedule_events`. Dentro de transação, use `scoped(t, trx)`. Ficam como estão: o `nextval('budget_number_seq')` e a busca de `budget_examples` (2d).
- **`parseAndCreate`:** confere o cliente na empresa **antes** de ler o texto. Se não achar, lança `"Cliente não encontrado"` (404) e não chama o parser nem a IA.
- **`updateStatus`:** sem linha → lança `"Orçamento não encontrado"`. O `approve` do controller responde `404` quando a mensagem tiver "não encontrado" e só então segue para `createOrderFromBudget`. Hoje o `catch` do `approve` dá `500` para todo erro. Os outros erros continuam `500`.
- **`budgets.controller.ts`:** o `persistPdf` passa a usar `scoped('budgets')`.
- **Handlers, `parser.ts` e `templateExtractor.ts`:** buscam preços e modelos com `scoped`.

- [ ] **Step 4: Ajustar** os quatro arquivos de teste listados com `itNaEmpresa(` só nos testes que chegam ao banco. As afirmações não mudam.

- [ ] **Step 5: Rodar e ver passar**

Run: `cd backend && npx jest --runInBand src/__tests__/integration/isolamentoOrcamentos.test.ts src/__tests__/integration/budgetFlow.test.ts src/modules/budgets && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add backend/src/modules/budgets backend/src/__tests__/integration/isolamentoOrcamentos.test.ts
git commit -m "feat(orçamentos): orçamentos, itens e cálculo de preço por empresa"
```

---

### Task 5: Imagens dos itens e fotos de referência; suíte, README e PR

**Files:**
- Modify: `backend/src/modules/budgetImages/itemImage.service.ts` (exceto `recoverStaleGenerating`), `budgetImages.controller.ts`, `backend/src/modules/budgets/referencePhoto.service.ts`
- Test: `backend/src/__tests__/integration/isolamentoImagens.test.ts`
- Modify: `README.md` (números dos testes)

**Interfaces:**
- Consumes: Tasks 1 e 4.
- Produces: nada novo.

- [ ] **Step 1: Escrever os testes** (`isolamentoImagens.test.ts`)

Empresas A e B. Gravar direto no banco, na empresa A: uma foto de referência `fA`, e um orçamento com um item `iA` com `image_status = 'PENDENTE'`. Use os valores de status que `itemImage.service.ts` usa. Com o token de B:
- `'fotos de referência de A não aparecem nem mudam para B'`: `GET /api/reference-photos` sem `fA`. `PUT` e `DELETE /api/reference-photos/<fA>` → `404`, e `fA` segue igual.
- `'imagem do item de A: 404'`: `GET /api/budget-items/<iA>/image-status`, `POST .../image/approve`, `POST .../image/reject` e `POST /api/budget-items/<iA>/photo` (com um arquivo pequeno) → `404`. O item segue igual.
- `'pendências do orçamento de A: 404'`: `GET /api/budgets/<orçamento de A>/image-pendings` → `404`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd backend && npx jest --runInBand src/__tests__/integration/isolamentoImagens.test.ts`
Expected: FAIL. B vê `fA` e recebe `200` no status do item.

- [ ] **Step 3: Implementar**

- `scoped`/`withCompany` em `budget_items`, `budgets` e `reference_photos` nesses três arquivos.
- `listPendings` confere antes que o orçamento é da empresa. Se não for, lança `"Orçamento não encontrado"`.
- `recoverStaleGenerating` fica com `db` e ganha um comentário: varre todas as empresas, é manutenção.

- [ ] **Step 4: Rodar e ver passar; suíte inteira**

Run: `npx jest --runInBand src/__tests__/integration/isolamentoImagens.test.ts`, depois `npx jest --runInBand > <workspace>/jest-2b.log 2>&1; grep -E "^Tests:|^Test Suites:|^FAIL" <workspace>/jest-2b.log`. Também `npx tsc --noEmit` e `npx eslint .`.
Expected: tudo passando; `tsc` e `eslint` sem erro.

- [ ] **Step 5: Commit, README, push e PR**

No README, atualizar o número de testes do backend com o da última execução.

```bash
git add backend/src/modules/budgetImages backend/src/modules/budgets/referencePhoto.service.ts backend/src/__tests__/integration/isolamentoImagens.test.ts README.md
git commit -m "feat(imagens): imagens de itens e fotos de referência por empresa"
git push -u origin feat/etapa-2b-clientes-orcamentos-precos
```

O PR leva os números de testes que rodaram de verdade e os passos da VPS abaixo. Esperar a CI. Não juntar o PR.

---

## Depois do merge (na VPS, quem roda é o Maicon)

Tem migration (telefone único por empresa). Antes de rodar, fazer o backup:
```bash
cd /root/vidracaria-app
git pull
docker compose build backend frontend
B=/root/backups-manuais/antes-etapa2b-$(date +%Y%m%d_%H%M%S).dump
docker exec vidracaria-db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$B" && chmod 600 "$B"
docker exec -i vidracaria-db pg_restore -f /dev/null < "$B" && echo "backup inteiro"
docker compose --profile tools run --rm migrate
docker compose up -d backend frontend
docker compose ps
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health
```

Esperado:
- aparece "backup inteiro";
- a migration roda sem erro;
- o `/health` dá `200`;
- clientes, orçamentos, preços e o PDF aparecem como antes.
