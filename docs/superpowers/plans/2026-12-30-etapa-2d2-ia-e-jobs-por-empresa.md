# Etapa 2d2 — IA e jobs por empresa: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A IA de cada vidraçaria aprende e busca só nos próprios orçamentos, itens, exemplos, modelos e preços. Os jobs da fila rodam dentro da empresa de quem pediu.

**Architecture:** Mesmo padrão da 2b e da 2c:
- leituras e edições com `scoped(tabela)`;
- inserções com `withCompany(linha)`;
- todo id que vem do corpo da requisição é conferido na empresa.
- Nas consultas SQL cruas do RAG (`db.raw` com `similarity`), o filtro `company_id = ?` entra no `WHERE`, com o valor de `currentCompanyId()`.

Os jobs do Bull passam a levar `companyId` no payload. Um helper novo, `rodarJobNaEmpresa(data, fn)`, roda o processador com `runAsCompany`. Job sem `companyId` falha e fica no log.

**Tech Stack:** Express, Knex/Postgres 16 com `pg_trgm`, Bull/Redis, Jest com banco real e supertest.

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md`. Seções usadas: 7.5 ("IA" e "Jobs") e 9 ("Jobs"). A divisão da etapa 2d (2d1 numeração, 2d2 IA e jobs, 2d3 índices e fim do `DEFAULT`) foi combinada com o Maicon.

**Branch:** `feat/etapa-2d2-ia-e-jobs-por-empresa`, a partir da `main`.

## Global Constraints

- "O aprendizado, os exemplos e a busca RAG passam a filtrar por empresa. Cada vidraçaria aprende só com os próprios orçamentos (proposta). Os preços de mercado gerais (`marketPrices.ts`) continuam iguais para todas" (7.5).
- "Todo job do Bull leva `companyId` no payload. O processador abre o mesmo tipo de transação com `app.company_id` antes de tocar no banco. Job sem `companyId` falha e é registrado no log" (7.5). A transação com `app.company_id` é da etapa 3. Aqui, o processador roda com `runAsCompany` e usa `scoped`.
- "Jobs: PDF e imagem da empresa B são gerados com os dados de B" (9).
- "Para cada rota de lista, detalhe, edição e exclusão, B não vê, não edita e não apaga o que é de A (404, não 403)" (9).
- A suíte de hoje continua passando: backend 90 suítes / 757 testes, frontend 5 arquivos / 41 testes. Não se apaga teste nem se afrouxa regra.
- `currentCompanyId()` fora de uma requisição continua falhando com "Requisição sem empresa no contexto".
- Português simples em mensagens, comentários e PR.

## Helpers que já existem

- `scoped(tabela, conn = db)` e `withCompany(linha | linhas)`, em `backend/src/shared/companyScope.ts`. `scoped('budgets as b')` filtra por `b.company_id`.
- `runAsCompany(companyId, fn)` e `currentCompanyId()`, em `backend/src/shared/companyContext.ts`.
- `criarEmpresaDeTeste`, `apagarEmpresaDeTeste` e `itNaEmpresa`, em `backend/src/__tests__/helpers/empresaDeTeste.ts`.

## Testes de serviço que chamam funções direto

Mesma regra das etapas anteriores:
- troque `it(` por `itNaEmpresa(` nos testes que chamam uma função que agora usa `scoped`/`withCompany`/`currentCompanyId`;
- se o banco simulado não tem a forma que `scoped` usa, ajuste o simulado, sem mudar o resultado esperado;
- se um teste de controller espera 400 ou 200 para um id de outra empresa, ele passa a esperar 404. Cada ajuste vai para o ledger.

## Fora desta parte (fica como está)

- **2d3:** índices compostos e a retirada do `DEFAULT` de `company_id`.
- **Etapa 3:** a transação com `app.company_id` e as políticas RLS.
- **Etapa 4:** arquivos por empresa (`companies/<id>/...`). O job de limpeza de imagens antigas (`imageCleanupJob.ts`) só apaga arquivos da pasta `raw` e não toca no banco. Fica como está.
- `recoverStaleGenerating()`: a varredura de itens presos em "gerando" continua no banco todo, de propósito. É uma tarefa interna, que só volta o status de itens parados há muito tempo. Leva um comentário dizendo isso, como o alerta de vencimento.
- `marketPrices.ts` continua igual para todas as empresas.

## Review Focus

1. **Busca RAG com `pg_trgm`.** O RAG tem dois caminhos: SQL cru com `similarity` (quando a extensão existe, como no banco de teste e em produção) e `ilike` (sem a extensão). Nos dois, B nunca recebe orçamento, item ou aprendizado de A. Teste na Task 1, que confere qual caminho rodou.
2. **Feedback da IA com ids de outra empresa.** `POST /api/ai/feedback` com o `log_id` ou o `item_id` de A, feito por B, dá 404. Nem o log nem o item de A mudam. Teste na Task 1.
3. **Exemplo de outra empresa no pedido de orçamento.** `POST /api/budgets/parse` com o `exampleId` de A, feito por B, dá 404 e não grava orçamento. Hoje o exemplo que não existe é ignorado sem aviso. Teste na Task 1.
4. **Job antigo na fila, sem `companyId`.** Depois do deploy, um job de imagem enfileirado antes (`{ itemId }`) falha com "Job sem empresa", fica no log e não muda nada no banco. A varredura volta o item ao normal depois do prazo. Teste na Task 2.
5. **Status do PDF de outra empresa.** `GET /api/budgets/pdf/status?jobId=` de um job de A, pedido por B, dá 404. Teste na Task 2.

---

### Task 1: IA por empresa

**Files:**
- Modify: `backend/src/shared/rag.service.ts`, `aiLearning.service.ts`, `aiParser.service.ts`
- Modify: `backend/src/modules/ai/ai.controller.ts`
- Modify: `backend/src/modules/config/config.service.ts` (exemplos) e `config.controller.ts`, se preciso para o 404
- Modify: `backend/src/modules/budgets/budgets.service.ts` (`exampleId` em `parseAndCreate`) e `budgets.controller.ts`, se preciso para o 404
- Modify (testes): `backend/src/shared/__tests__/rag.service.test.ts`, `aiLearning.service.test.ts`, `ai.service.test.ts` e os de config e budgets que quebrarem pelo mesmo motivo
- Test: `backend/src/__tests__/integration/isolamentoIA.test.ts`

**Interfaces:**
- Consumes: `scoped`, `withCompany`, `currentCompanyId`.
- Produces: `export async function buildCatalogContext()`, em `aiParser.service.ts`. Hoje é privada; passa a ser exportada só para o teste.

- [ ] **Step 1: Escrever os testes** (`isolamentoIA.test.ts`, banco real)

Empresas A e B novas. A tem:
- um cliente;
- um orçamento com `search_text` `'box banheiro temperado ia-isolamento-a'`;
- um item com o mesmo `search_text`;
- um `ai_learning_logs` com `feedback 'ACEITO'`, `feedback_type 'accepted'` e `search_text` igual;
- um `product_templates` ativo `'Modelo IA da A'`;
- um `glass_prices` `'Vidro IA da A'`;
- um `budget_examples` `'Exemplo IA da A'`.

Os testes:
- `'B não acha nada de A na busca RAG'`:
  - com `runAsCompany(B)`, `retrieveRelevantDocs('box banheiro temperado ia-isolamento-a', 10)` não traz nenhum documento cujo `metadata.id` seja o orçamento, o item ou o log de A;
  - com `runAsCompany(A)`, a mesma busca traz o orçamento de A. Isso prova que a busca funciona e não está só vazia;
  - o teste confere que o banco tem `pg_trgm` (`SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm'`), para saber que o caminho do SQL cru rodou.
- `'B não aprende com A'`:
  - com `runAsCompany(B)`, `getLearningContext()` não traz exemplo de A;
  - `getErrorStats()` de B conta 0 interações;
  - com `runAsCompany(A)`, `getErrorStats()` conta pelo menos 1.
- `'o catálogo do pedido para a IA é só da empresa'`:
  - com `runAsCompany(B)`, `buildCatalogContext()` não tem `'Modelo IA da A'` nem `'Vidro IA da A'`.
- `'a interação nova fica na empresa'`:
  - com `runAsCompany(B)`, `recordInteraction({ interactionText: 'teste B' })` grava um log com `company_id = B`.
- `'B não dá feedback no que é de A'`:
  - `POST /api/ai/feedback` com o token de B, o `log_id` e o `item_id` de A e `feedback_type 'adjusted'` → 404;
  - com o `log_id` de A e um item de B → 404;
  - o log de A não muda (`final_prices`, `feedback_type`), e o item de A não muda.
- `'B não vê nem usa os exemplos de A'`, com o token de B:
  - `GET /api/config/examples` não contém o exemplo de A;
  - `GET /api/config/examples/:id` → 404;
  - `DELETE /api/config/examples/:id` → 404, e o exemplo de A continua sem `deleted_at`;
  - `POST /api/budgets/parse` com um cliente de B e o `exampleId` de A → 404, e B não ganha orçamento;
  - `POST /api/config/examples` feito por B grava com `company_id = B`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/__tests__/integration/isolamentoIA.test.ts`
Expected: FAIL. B acha o orçamento de A na busca, vê o exemplo de A e dá feedback no log de A.

- [ ] **Step 3: Implementar**

- `rag.service.ts`:
  - as três buscas (`searchBudgets`, `searchBudgetItems`, `searchLearningLogs`) filtram pela empresa nos dois caminhos. No SQL cru, entra `AND b.company_id = ?` (ou `bi.`, ou `ai_learning_logs.`). No `ilike`, entra `scoped('budgets as b')`, e assim por diante;
  - os `join`s com `clients` e `budgets` continuam como estão, porque o registro de partida já é da empresa;
  - `searchTemplates` e `resolveTemplateItemNames`/`resolveTemplateItemsMetadata`: `product_templates`, `template_items`, `glass_prices`, `accessories` e `labor_prices` com `scoped`.
- `aiLearning.service.ts`:
  - `recordInteraction` grava com `withCompany`;
  - `recordFeedback`, `getLearningContext` e `getErrorStats` usam `scoped('ai_learning_logs')`;
  - `recordFeedback` passa a devolver `Promise<boolean>`: `false` quando o log não é da empresa. As outras falhas continuam silenciosas, como hoje.
- `aiParser.service.ts`: `buildCatalogContext` com `scoped` e exportada.
- `ai.controller.ts`:
  - o item com `scoped('budget_items')`, inclusive no `update`;
  - se `recordFeedback` devolver `false`, a resposta é 404 `'Registro da IA não encontrado.'`, antes de mexer no item.
- `config.service.ts`: os exemplos (`getBudgetExamples`, `getBudgetExampleById`, `createBudgetExample` com `withCompany`, `deleteBudgetExample`) e os `template_items` lidos para o exemplo, com `scoped`. Exemplo de outra empresa → o mesmo 404 que o controller já dá para exemplo inexistente.
- `budgets.service.ts`, em `parseAndCreate`:
  - o exemplo com `scoped('budget_examples')`;
  - quando `exampleId` vem e o exemplo não é da empresa, lança `'Exemplo não encontrado'`, antes de ler o texto ou chamar a IA;
  - o controller responde 404 para essa mensagem, como já faz com `'Cliente não encontrado'`.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx jest --runInBand src/__tests__/integration/isolamentoIA.test.ts src/shared/__tests__ src/modules/ai src/modules/config src/modules/budgets src/__tests__/integration/budgetFlow.test.ts`
Expected: tudo passando.

- [ ] **Step 5: Commit**

```bash
git add backend/src/shared backend/src/modules/ai backend/src/modules/config backend/src/modules/budgets backend/src/__tests__/integration/isolamentoIA.test.ts
git commit -m "feat(ia): IA, aprendizado e exemplos por empresa"
```

---

### Task 2: Jobs com a empresa; suíte, README e PR

**Files:**
- Create: `backend/src/shared/jobsDaEmpresa.ts`
- Modify: `backend/src/jobs/imageGenerationJob.ts`, `backend/src/jobs/generatePdfJob.ts`
- Modify: `backend/src/modules/budgetImages/itemImage.service.ts` (`enqueue` e o comentário de `recoverStaleGenerating`)
- Modify: `backend/src/modules/budgets/budgets.controller.ts` (`getPdfStatus`)
- Test: `backend/src/__tests__/integration/jobsPorEmpresa.test.ts`
- Modify: `README.md` (números dos testes)

**Interfaces:**
- Consumes: `runAsCompany`, `currentCompanyId`, `scoped`.
- Produces:
  - `export async function rodarJobNaEmpresa<T>(data: { companyId?: string } | null | undefined, nomeDoJob: string, fn: () => Promise<T>): Promise<T>`, em `shared/jobsDaEmpresa.ts`. Sem `companyId`, faz `logger.error('[<nomeDoJob>] Job sem empresa', ...)` e lança `Error('Job sem empresa')`. Com `companyId`, roda `fn` dentro de `runAsCompany`.
  - `export async function processarGeracaoDeImagem(data: { itemId: string; companyId?: string })`, em `imageGenerationJob.ts`. É o corpo de hoje do `imageQueue.process`, agora testável. O `process` só chama esta função com `job.data`.
  - `export async function processarPdf(data: { budgetId: string; companyId?: string })`, em `generatePdfJob.ts`, do mesmo jeito.

- [ ] **Step 1: Escrever os testes** (`jobsPorEmpresa.test.ts`, banco real)

Empresas A e B novas, cada uma com um orçamento e um item **sem** `base_photo_url`. Assim o job termina em `sem_geracao` sem chamar a IA de imagem.
- `'o job de imagem roda com os dados da empresa'`: `processarGeracaoDeImagem({ itemId: itemB, companyId: B })` → `{ status: 'sem_geracao' }`, e o item de B fica `sem_geracao`.
- `'job de uma empresa não mexe no item da outra'`:
  - `processarGeracaoDeImagem({ itemId: itemB, companyId: A })` rejeita com "não encontrado";
  - o `image_gen_status` do item de B não muda.
- `'job sem empresa falha e não mexe em nada'`:
  - `processarGeracaoDeImagem({ itemId: itemB })` rejeita com "Job sem empresa";
  - o item de B não muda;
  - `logger.error` foi chamado com uma mensagem que contém "Job sem empresa" (`jest.spyOn`).
- `'o PDF de uma empresa não sai com o orçamento da outra'`: `processarPdf({ budgetId: orcamentoA, companyId: B })` rejeita, e o `pdf_url` do orçamento de A continua nulo.
- `'o pedido de imagem leva a empresa'`:
  - com `jest.mock('../../config/queue')`, `imageQueue.add` vira um `jest.fn` que resolve;
  - chame dentro de `runAsCompany(B)` a função pública de `itemImage.service` que dispara `enqueue` para o item de B. Use a mesma que a rota de foto base usa; confira no service;
  - `imageQueue.add` recebeu `{ itemId: itemB, companyId: B }`.
  - Se for difícil simular a fila no mesmo arquivo dos testes acima, ponha este teste num arquivo próprio: `jobsPorEmpresa.fila.test.ts`.
- `'status do PDF de outra empresa dá 404'`:
  - com `pdfQueue.getJob` simulado devolvendo `{ data: { budgetId: orcamentoA, companyId: A }, getState: async () => 'completed', returnvalue: { pdfUrl: 'x' } }`;
  - `GET /api/budgets/pdf/status?jobId=1` com o token de B → 404;
  - com o token de A → 200.
  - Confira a rota exata do status em `budgets.routes.ts`. Este teste pode ficar no arquivo da fila.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/__tests__/integration/jobsPorEmpresa`
Expected: FAIL, porque `processarGeracaoDeImagem` e `processarPdf` não existem.

- [ ] **Step 3: Implementar**

- `shared/jobsDaEmpresa.ts`: `rodarJobNaEmpresa`, como nas Interfaces.
- `imageGenerationJob.ts`:
  - `processarGeracaoDeImagem` roda o corpo de hoje dentro de `rodarJobNaEmpresa(data, 'ImageGenJob', ...)`;
  - todas as leituras e edições de `budget_items` com `scoped`;
  - quando o item não é achado, o `catch` não tenta marcar erro em nada: não há item da empresa para marcar;
  - `imageQueue.process(async (job) => processarGeracaoDeImagem(job.data))`.
- `generatePdfJob.ts`: `processarPdf` do mesmo jeito. `getBudget` já usa `scoped` desde a 2b, e o `update` de `budgets` passa a usar `scoped`.
- `itemImage.service.ts`:
  - `enqueue` põe `companyId: currentCompanyId()` no payload;
  - `recoverStaleGenerating` ganha o comentário "Varre todas as empresas de propósito: é tarefa interna e só volta itens parados há muito tempo. A empresa não importa aqui.".
- `budgets.controller.ts`, em `getPdfStatus`: se `job.data?.companyId !== currentCompanyId()`, a resposta é 404 `'Job não encontrado'`, a mesma de job inexistente.

- [ ] **Step 4: Rodar e ver passar; suíte inteira**

Run, nesta ordem:
- `npx jest --runInBand src/__tests__/integration/jobsPorEmpresa src/modules/budgetImages src/modules/budgets`;
- `npx jest --runInBand > <workspace>/jest-2d2.log 2>&1; grep -E "^Tests:|^Test Suites:|^FAIL" <workspace>/jest-2d2.log`, em segundo plano;
- `npx tsc --noEmit -p tsconfig.json`;
- `npx eslint .`;
- no frontend, `npm test` e `npm run build`.

Expected:
- tudo passando;
- `tsc` sem erro;
- `eslint` sem erro e com no máximo 58 avisos.

O teste da página pública (`landing.test.tsx`) passou do tempo limite de 5 s nesta máquina na 2d1, e passou sozinho e na CI. Se acontecer de novo, rode o arquivo sozinho e anote no ledger e no PR. Não aumente o tempo limite.

- [ ] **Step 5: Commit, README, push e PR**

No README, atualize o número de testes do backend com o da última execução.

```bash
git add backend/src/shared/jobsDaEmpresa.ts backend/src/jobs backend/src/modules/budgetImages backend/src/modules/budgets backend/src/__tests__/integration README.md
git commit -m "feat(jobs): jobs de imagem e PDF com a empresa"
```

O PR leva os números de testes que rodaram de verdade e os passos da VPS. Esta parte não tem migração:

```bash
cd /root/vidracaria-app
git pull
docker compose build backend frontend
docker compose up -d backend frontend
docker compose ps
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health
```

Push e PR vão direto, sem pedir. Espere a CI. Não junte o PR.
