# Etapa 2a — A empresa de quem está usando: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fazer o token e o contexto de cada requisição levarem a empresa de quem está logado, e barrar empresa bloqueada no login e em toda requisição.

**Architecture:** O login e a renovação passam a pôr `companyId` (de `users.company_id`) no token. O middleware `authenticate` lê o `companyId` do token, confere na tabela `companies` se a empresa está ativa, e guarda o `companyId` no `asyncContext`. Uma função `currentCompanyId()` devolve a empresa da requisição: é a peça que as partes 2b a 2d vão usar para filtrar e gravar. Nesta parte, nenhuma consulta de dados muda ainda.

**Tech Stack:** Express, jsonwebtoken, Knex/Postgres 16, Jest com banco real e supertest; React/axios e Vitest no frontend.

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md` (7.5 "Contexto da requisição", 7.6 "Bloquear e desbloquear", 10 etapa 2).

## Divisão da etapa 2

A etapa 2 mexe em 379 pontos de acesso ao banco em 41 arquivos. Num PR só, ela não fica "pequena o bastante para revisar e publicar uma de cada vez" (seção 3 do desenho). Por isso vira quatro PRs, cada um com plano próprio, nesta ordem:

- **2a (este plano):** `companyId` no token e no contexto, e o bloqueio de empresa.
- **2b:** clientes, orçamentos (com itens, leitura de texto e modelos), preços, parâmetros e `company_settings`. Filtros e gravações com a empresa, mais testes de isolamento A/B por rota.
- **2c:** OS, agenda, instalações, medições, compras, financeiro, painel, notificações, equipe, usuários, auditoria, LGPD e fiscal, com o mesmo padrão da 2b.
- **2d:** IA e RAG por empresa, chave do cache com a empresa, `companyId` nos jobs do Bull e nas tarefas agendadas, campos únicos por empresa (7.3), contadores (7.4), índices compostos, e a remoção do `DEFAULT` de `company_id` (só depois de todo `insert` gravar a empresa).

As funções `SECURITY DEFINER` de login sem empresa (7.5) passam para a etapa 3. Elas só são necessárias quando a trava RLS liga, e só dá para testá-las de verdade junto com ela, com o usuário do app.

## Global Constraints

- O token passa a levar `companyId` (7.5).
- Empresa bloqueada "não consegue fazer login. Quem já está logado recebe 403 com a mensagem "Acesso suspenso. Fale com o suporte." na próxima requisição" (7.6). Vale também para empresa com `deleted_at` preenchido.
- Para quem usa uma empresa ativa, nada muda: mesmo login, mesmas telas (7.8).
- A suíte de hoje continua passando: backend 67 suítes / 643 testes, frontend 4 arquivos / 37 testes. Não se apaga teste nem se afrouxa regra.
- O token fixo `DUMMY_TOKEN_FOR_TESTS` (só com `NODE_ENV=test`) passa a valer para a empresa modelo (`TEMPLATE_COMPANY_ID`, de `backend/src/shared/companies.ts`).
- Português simples em mensagens, comentários e PR.

## Review Focus

1. **Token emitido antes do deploy, sem `companyId`:** quem está logado não pode ser jogado para fora nem ver erro. O 401 leva o frontend a renovar o token (ele já faz isso), e a renovação, que lê o usuário no banco, emite um token novo com a empresa. Teste "renovação com refresh token antigo, sem companyId, devolve token com a empresa" (Task 2).
2. **Senha errada numa empresa bloqueada:** a resposta deve ser "E-mail ou senha inválidos", para não revelar que o e-mail existe nem que a empresa foi bloqueada. Teste na Task 2.
3. **Empresa bloqueada com alguém no meio do uso:** a próxima requisição dá 403 com o código `EMPRESA_BLOQUEADA`, e a tela volta para o login com o aviso, em vez de mostrar erros soltos. Task 1 (backend) e Task 3 (frontend).
4. **Token de teste da suíte** (`DUMMY_TOKEN_FOR_TESTS`, em 14 arquivos): deve continuar funcionando e cair na empresa modelo. Teste na Task 1 mais a suíte inteira.
5. **`currentCompanyId()` chamado fora de uma requisição** (tarefa agendada, job, script): deve falhar com uma mensagem clara, nunca devolver `undefined` nem uma empresa qualquer. Teste na Task 1.

---

### Task 1: Empresa no contexto e bloqueio em toda requisição

**Files:**
- Modify: `backend/src/shared/asyncContext.ts` (campo `companyId?: string` em `AppContext`)
- Create: `backend/src/shared/companyContext.ts`
- Create: `backend/src/shared/companyStatus.ts`
- Modify: `backend/src/shared/errors.ts` (classe nova)
- Modify: `backend/src/middleware/errorHandler.ts` (tratar `AppError`)
- Modify: `backend/src/middleware/auth.ts`
- Modify: `backend/src/middleware/__tests__/auth.test.ts` (só o necessário para o middleware assíncrono)
- Test: `backend/src/middleware/__tests__/authEmpresa.test.ts` (banco real, JWT real)

**Interfaces:**
- Produces:
  - `currentCompanyId(): string` em `shared/companyContext.ts`. Lê `asyncContext.getStore()?.companyId`. Sem empresa, lança `Error('Requisição sem empresa no contexto')`.
  - `companyIsActive(companyId: string): Promise<boolean>` em `shared/companyStatus.ts`. Devolve `true` só se existir linha em `companies` com esse `id`, `status = 'ATIVA'` e `deleted_at is null`.
  - `class EmpresaBloqueadaError extends AppError` em `shared/errors.ts`: mensagem `'Acesso suspenso. Fale com o suporte.'`, status `403`, código `'EMPRESA_BLOQUEADA'`.
  - `AuthRequest['user']` ganha `companyId: string`.
  - O `errorHandler` passa a responder `AppError` com `res.status(err.statusCode).json({ error: err.message, code: err.code })`, antes das regras por texto. Hoje nenhum código lança `AppError` (conferido com grep), então nada muda para as rotas atuais.

- [ ] **Step 1: Escrever os testes**

Arquivo `authEmpresa.test.ts`. Os tokens são assinados com `jsonwebtoken` e o `JWT_SECRET` do ambiente de teste. A Empresa B é criada no `beforeAll` com `db('companies').insert(...)` e apagada no `afterAll`, porque o middleware usa o `db` global, fora de qualquer transação do teste. Chamar o middleware dentro de `asyncContext.run({ requestId: 'r1' }, ...)`, com `req`/`res` falsos, no mesmo padrão de `auth.test.ts`. O `next` lê `currentCompanyId()`.

Testes:
- `'token com empresa ativa: segue e põe a empresa no contexto'`: `next` chamado uma vez; dentro dele, `currentCompanyId()` é o id da Empresa B, e `req.user.companyId` também.
- `'token sem companyId: 401'`: token só com `userId` e `role` → `res.statusCode === 401` e `next` não é chamado.
- `'empresa bloqueada: 403 com a mensagem do desenho'`: depois de `update companies set status = 'BLOQUEADA'` na Empresa B → status `403` e corpo `{ error: 'Acesso suspenso. Fale com o suporte.', code: 'EMPRESA_BLOQUEADA' }`. No fim do teste, devolver para `'ATIVA'`.
- `'empresa apagada (deleted_at): 403 igual'`.
- `'token de teste vale para a empresa modelo'`: `Bearer DUMMY_TOKEN_FOR_TESTS` → `currentCompanyId() === TEMPLATE_COMPANY_ID`.
- `'currentCompanyId fora de requisição falha com mensagem clara'`: fora de `asyncContext.run`, `expect(() => currentCompanyId()).toThrow('Requisição sem empresa no contexto')`.
- `'errorHandler responde AppError com o status e o código dela'`: chamar `errorHandler(new EmpresaBloqueadaError(), req, res, next)` → `403` e `{ error: 'Acesso suspenso. Fale com o suporte.', code: 'EMPRESA_BLOQUEADA' }`.

- [ ] **Step 2: Rodar e ver falhar**

Mesmo banco descartável da etapa 1 (`vid-ci-db` na porta 55432 e `vid-ci-redis` na 56379, `npm ci`, `npm run test:setup`), com as variáveis de sempre:
```bash
export DATABASE_URL=postgres://test:test@localhost:55432/vidtest TEST_DATABASE_URL=postgres://test:test@localhost:55432/vidtest REDIS_URL=redis://localhost:56379 JWT_SECRET=test-secret NODE_ENV=test
npx jest --runInBand src/middleware/__tests__/authEmpresa.test.ts
```
Expected: FAIL, primeiro por não achar `../../shared/companyContext`.

- [ ] **Step 3: Implementar**

- `authenticate` vira `async`. A ordem é:
  1. pegar o token;
  2. se for o token de teste (só com `NODE_ENV=test`), usar `companyId = TEMPLATE_COMPANY_ID`; senão, `jwt.verify`;
  3. sem `companyId` no token → `401 { error: 'Token inválido ou expirado' }` (a mesma mensagem de hoje, para o frontend renovar);
  4. `companyIsActive(companyId)` falso → `403` com o corpo de `EmpresaBloqueadaError`;
  5. preencher `req.user` e `context.userId`/`context.companyId`;
  6. chamar `next()`.

  Um erro do banco no passo 4 vai para `next(err)`, e não vira 401.
- Em `auth.test.ts`, os testes de hoje passam a esperar o middleware (`await`) e podem simular `companyStatus` com `jest.doMock('../../shared/companyStatus', ...)`, ao lado do `env` que já é simulado. As afirmações não mudam.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx jest --runInBand src/middleware`
Expected: PASS, os 7 testes novos e os de `auth.test.ts`.

- [ ] **Step 5: Commit**

```bash
git add backend/src/shared/asyncContext.ts backend/src/shared/companyContext.ts backend/src/shared/companyStatus.ts backend/src/shared/errors.ts backend/src/middleware/errorHandler.ts backend/src/middleware/auth.ts backend/src/middleware/__tests__/auth.test.ts backend/src/middleware/__tests__/authEmpresa.test.ts
git commit -m "feat(auth): empresa no contexto e bloqueio em toda requisição"
```

### Task 2: Login e renovação com a empresa

**Files:**
- Modify: `backend/src/modules/auth/auth.service.ts`
- Modify: `backend/src/modules/auth/auth.controller.ts` (renovação de empresa bloqueada: 403, não 401)
- Modify: `backend/src/modules/auth/__tests__/auth.service.test.ts` (só o necessário para o mock devolver `company_id`)
- Test: `backend/src/__tests__/integration/loginEmpresa.test.ts` (supertest + banco real)

**Interfaces:**
- Consumes: `companyIsActive` e `EmpresaBloqueadaError` (Task 1).
- Produces:
  - o payload do access token e do refresh token passa a ser `{ userId, role, teamMemberId, companyId }`;
  - a resposta do login (`user`) e o `getMe` ganham `companyId`.

- [ ] **Step 1: Escrever os testes**

Arquivo `loginEmpresa.test.ts`, com `request(app)` como em `budgetFlow.test.ts`. No `beforeAll`: criar a Empresa B e um usuário dela, `{ name, email: 'login-b@teste.local', password_hash: await bcrypt.hash('SenhaB12345', 10), role: 'ADMIN', company_id: <B> }`. No `afterAll`: apagar o usuário e depois a empresa. Se o `loginRateLimiter` atrapalhar os vários logins seguidos, conferir como ele se comporta com `NODE_ENV=test` antes de mexer, e registrar a decisão no ledger.

Testes:
- `'login devolve token com a empresa do usuário'`: `POST /api/auth/login` → `200`; `jwt.decode(accessToken).companyId === B`; `body.user.companyId === B`.
- `'login de empresa bloqueada: 403 com a mensagem do desenho'`: bloquear B → login com a senha certa → `403`, `{ error: 'Acesso suspenso. Fale com o suporte.', code: 'EMPRESA_BLOQUEADA' }`. Desbloquear no fim.
- `'senha errada em empresa bloqueada não revela o bloqueio'`: bloquear B → login com senha errada → `401` e `error === 'E-mail ou senha inválidos'`.
- `'renovação devolve token com a empresa'`: pegar o cookie `refreshToken` do login → `POST /api/auth/refresh` com o cookie → `200` e `jwt.decode(accessToken).companyId === B`.
- `'renovação com refresh token antigo, sem companyId, devolve token com a empresa'`: assinar à mão um refresh token `{ userId, role, teamMemberId }` com `JWT_REFRESH_SECRET` (o mesmo valor de reserva que `auth.service.ts` usa quando a variável não existe) → `200`, e o token novo tem `companyId === B`.
- `'renovação de empresa bloqueada: 403'`: bloquear B → refresh com o cookie → `403` com `code: 'EMPRESA_BLOQUEADA'`. O cookie é apagado, como já acontece na falha de hoje.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/__tests__/integration/loginEmpresa.test.ts`
Expected: FAIL. O primeiro teste falha em `companyId` `undefined`, e o de bloqueio dá `200` em vez de `403`.

- [ ] **Step 3: Implementar**

- No `login`, só **depois** de a senha conferir: `companyIsActive(user.company_id)` falso → `throw new EmpresaBloqueadaError()`. O `errorHandler` da Task 1 responde 403.
- No `refreshToken`, a mesma conferência depois de ler o usuário. Hoje o `catch` de `refreshToken` transforma todo erro em "Refresh token inválido ou expirado". `EmpresaBloqueadaError` precisa passar adiante sem virar 401, e o `refresh` do controller deve responder `403` com o corpo dela e apagar o cookie.
- `companyId: user.company_id` nos dois `jwt.sign` de cada função, e no `user` do login e do `getMe`.
- Em `auth.service.test.ts`, o mock de `first` passa a devolver `company_id`, e o teste simula `companyStatus` (ativa). As afirmações de hoje não mudam.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx jest --runInBand src/__tests__/integration/loginEmpresa.test.ts src/modules/auth src/middleware`
Expected: PASS.

- [ ] **Step 5: Suíte inteira e commit**

Run: `npx jest --runInBand > <workspace>/jest-2a.log 2>&1; tail -5 <workspace>/jest-2a.log`
Expected: 69 suítes, 643 + 13 testes, todos passando.

```bash
git add backend/src/modules/auth/auth.service.ts backend/src/modules/auth/auth.controller.ts backend/src/modules/auth/__tests__/auth.service.test.ts backend/src/__tests__/integration/loginEmpresa.test.ts
git commit -m "feat(auth): login e renovação levam a empresa e barram empresa bloqueada"
```

### Task 3: Tela volta para o login quando a empresa é bloqueada

**Files:**
- Create: `frontend/src/services/empresaBloqueada.ts`
- Modify: `frontend/src/services/api.ts` (interceptor de resposta)
- Modify: a página de login (localizar com `grep -rln "auth/login\|useAuthStore" frontend/src/pages`), para mostrar o aviso
- Test: `frontend/src/services/__tests__/empresaBloqueada.test.ts`

**Interfaces:**
- Consumes: resposta `403 { error, code: 'EMPRESA_BLOQUEADA' }` (Tasks 1 e 2).
- Produces:
  - `ehEmpresaBloqueada(error: unknown): boolean`: verdadeiro só para resposta axios com `status === 403` e `data.code === 'EMPRESA_BLOQUEADA'`;
  - `const AVISO_EMPRESA_BLOQUEADA = 'Acesso suspenso. Fale com o suporte.'`.

- [ ] **Step 1: Escrever os testes**

- `'reconhece o 403 de empresa bloqueada'`: `{ response: { status: 403, data: { code: 'EMPRESA_BLOQUEADA' } } }` → `true`.
- `'não confunde com outro 403'`: `{ response: { status: 403, data: { error: 'Acesso negado: privilégios insuficientes' } } }` → `false`.
- `'não confunde com 401'` → `false`; `'erro sem resposta'` (rede caiu) → `false`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd frontend && npx vitest run src/services/__tests__/empresaBloqueada.test.ts`
Expected: FAIL (módulo não existe).

- [ ] **Step 3: Implementar**

- No interceptor de resposta de `api.ts`, antes da regra do 401: se `ehEmpresaBloqueada(error)`, chamar `useAuthStore.getState().logout()` e ir para `/login?aviso=empresa-bloqueada`. Não tentar renovar o token.
- Na página de login: com `aviso=empresa-bloqueada` na URL, mostrar `AVISO_EMPRESA_BLOQUEADA` no mesmo lugar e estilo das mensagens de erro de login que já existem. O 403 do próprio login já traz a mensagem em `error`. Conferir que a página mostra o `error` do backend, e não um texto fixo.

- [ ] **Step 4: Rodar e ver passar; suíte do frontend**

Run: `npx vitest run` e `npx tsc --noEmit -p tsconfig.json`
Expected: 5 arquivos, 41 testes passando, e `tsc` sem erro.

- [ ] **Step 5: Commit, README, push e PR**

No README, atualizar os números dos testes do backend e do frontend com os da última execução.

```bash
git add frontend/src/services/empresaBloqueada.ts frontend/src/services/api.ts frontend/src/services/__tests__/empresaBloqueada.test.ts <página de login> README.md
git commit -m "feat(front): volta para o login com aviso quando a empresa é bloqueada"
git push -u origin feat/etapa-2a-empresa-no-login
```

PR com os números de testes que rodaram de verdade e os passos da VPS abaixo. Esperar a CI. Não juntar o PR.

---

## Depois do merge (na VPS, quem roda é o Maicon)

Sem migration. Só backend e frontend novos:
```bash
cd /root/vidracaria-app
git pull
docker compose build backend frontend
docker compose up -d backend frontend
docker compose ps
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health
```

Esperado:
- os containers `vidracaria-backend` e `vidracaria-frontend` aparecem criados agora;
- o `/health` dá `200`;
- quem estava logado continua logado: o primeiro 401 renova o token sozinho;
- sair e entrar de novo funciona.
