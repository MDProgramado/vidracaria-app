# Etapa 6 — suporte da plataforma: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O Maicon entra no sistema de uma vidraçaria pelo painel, como o usuário oculto "Suporte da plataforma". O acesso fica registrado, dura 1 hora, toda gravação feita nele vai para a auditoria, e a vidraçaria vê os acessos dos últimos 30 dias. No fim, saem as sequências globais. Junto, dois ajustes na tela de saúde.

**Architecture:**
- **Usuário de suporte.**
  - `users.is_platform_support`: um por empresa, papel ADMIN, sem senha (`password_hash = '!'`).
  - A migration cria esse usuário para todas as empresas que já existem.
  - O cadastro de vidraçaria (etapa 5) cria junto com a empresa.
  - A entrada no suporte também cria, se faltar. O script de limpeza dos testes apaga os usuários, e a entrada se recupera sozinha.
  - O login normal e a renovação não acham esse usuário (funções SQL de login).
  - Ele não aparece nas listas, nas contagens nem no aviso de senha fraca.
- **Entrar para suporte.**
  - `POST /api/plataforma/empresas/:id/suporte` grava uma linha em `platform_access_logs`, com trava por empresa. A linha tem início, `expires_at` = início + 1 h, `ended_at` e IP.
  - A rota devolve um token de empresa de 1 hora: `{ userId: <suporte>, role: 'ADMIN', companyId, supportBy: <admin>, acessoId }`. Não há cookie de renovação.
  - O `authenticate` aceita esse token só enquanto a linha do acesso estiver aberta (`ended_at` nulo e `expires_at` no futuro).
  - Fora o caso do suporte, o `authenticate` continua como hoje.
- **Auditoria.**
  - `audit_logs.support_by`.
  - Durante o suporte, toda requisição POST, PUT, PATCH e DELETE grava uma linha em `audit_logs`, com `support_by`, ao terminar a resposta.
  - Os registros que o `AuditService` e o `auditMiddleware` já gravam levam `support_by` quando estão no suporte.
- **Frontend.**
  - O painel ganha o botão "Entrar para suporte". Ele guarda a sessão de suporte no `authStore` e abre o sistema numa aba nova.
  - Na sessão de suporte, o app não tenta renovar o token. Num 401, encerra e volta para `/plataforma`.
  - A faixa "Suporte da plataforma acessando" fica no topo do `AppShell`, com o botão "Sair do suporte".
  - O painel inicial mostra os acessos dos últimos 30 dias.
- **Saúde.** A taxa de erros conta só respostas 5xx. Sem S3, o card de arquivos diz "Arquivos no servidor (sem S3)", sem erro.
- **Sequências globais.** `budget_number_seq`, `order_number_seq` e `client_code_seq` saem numa migration final.

**Tech Stack:** Express 4, Knex 3.2.10, Postgres 16 com RLS, zod, jsonwebtoken, Jest com banco real e supertest, React + Vitest.

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md`:
- 7.4: numeração e sequências globais;
- 7.6: admin da plataforma;
- 7.7: entrar no sistema de uma vidraçaria (suporte);
- 9: Plataforma;
- 10: etapa 6.

**Base:** a etapa 5 está na `main` (`4e73862`).

**Branch:** `feat/etapa-6-suporte-da-plataforma`, a partir da `main`.

## Global Constraints

Verbatim da seção 7.7:
- "Cada empresa tem um usuário oculto "Suporte da plataforma" (proposta), criado junto com a empresa (para a empresa modelo, pela migration). Ele tem `is_platform_support = true`, papel ADMIN e nenhuma senha (não entra pelo login normal). Não aparece nas listas de usuários, nas contagens nem nas notificações."
- "O sistema emite um token de empresa para esse usuário, com `companyId` da vidraçaria, `supportBy: <id do admin da plataforma>` e validade de 1 hora, sem renovação automática."
- "Fica gravado em `platform_access_logs`: admin, empresa, início, fim (ao sair ou quando o token vence), IP."
- "Durante o acesso de suporte, **toda** gravação (POST, PUT, PATCH, DELETE, em qualquer rota) vai para `audit_logs` com a marca de suporte (`support_by`). Fora do suporte, a auditoria continua como hoje."
- "Enquanto o acesso durar, aparece uma faixa no topo da tela: "Suporte da plataforma acessando". [...] Os usuários da empresa veem um aviso no painel inicial com os acessos de suporte dos últimos 30 dias."

Da seção 7.4: "As sequências globais ficam no banco até o fim do projeto e são removidas numa migration final."

Da seção 9: "Acesso de suporte gera registro, vence em 1 hora e toda gravação feita nele aparece na auditoria. O usuário oculto de suporte não aparece em listas nem contagens."

E também:
- Cada migration tem um `down` que funciona.
- A suíte de hoje continua passando: backend 111 suítes / 872 testes; frontend 11 arquivos / 61 testes. Um teste só muda ou sai quando a regra que ele prova muda ou sai, e o PR diz qual.
- `eslint` do backend com no máximo 58 avisos (hoje 56).
- Nenhuma senha ou token em log, commit, PR ou arquivo.
- Ganchos `beforeAll`/`afterAll` dos testes ficam dentro do `describe` (o `setup.ts` fecha o banco antes dos ganchos de nível de cima).
- `runAsCompany(id, fn)`: a consulta do Knex roda com `await` dentro de `fn`.
- Português simples em mensagens, comentários e PR.

Textos fixos:
- Nome do usuário oculto: "Suporte da plataforma". E-mail: `suporte-<id da empresa>@plataforma.invalid`.
- Botão do painel: "Entrar para suporte".
- Vidraçaria bloqueada: 400 `{ error: 'A vidraçaria está bloqueada. Desbloqueie para entrar.' }`.
- Token de suporte encerrado ou vencido: 401 `{ error: 'O acesso de suporte terminou.' }`.
- Faixa: "Suporte da plataforma acessando", "até HH:MM" e o botão "Sair do suporte".
- Aviso do painel inicial: título "Acessos do suporte da plataforma nos últimos 30 dias". Cada linha diz "<data e hora do início> até <hora do fim>", ou "em andamento".
- Marca na tela de auditoria: "Suporte".
- Card de arquivos sem S3: "Arquivos no servidor (sem S3)".

## Review Focus

1. **Token de suporte depois de "Sair do suporte" ou depois de 1 hora.** Qualquer rota dá 401 "O acesso de suporte terminou.", mesmo com o JWT ainda dentro da validade (quem saiu). Teste na Task 2.
2. **O usuário oculto escapa para a vidraçaria.** Ele não aparece em `GET /api/users`, não conta no painel, não entra no aviso de senha fraca. Editar ou apagar pelo id dá 404, e o login normal com o e-mail dele dá 401. Teste na Task 1.
3. **Gravação no suporte numa rota sem `auditMiddleware`** (ex.: `POST /api/clients`): aparece em `audit_logs` com `support_by`. A mesma gravação feita pelo ADMIN da vidraçaria não ganha `support_by`. Teste na Task 3.
4. **A sessão de suporte cai em outra sessão.** Num 401, o app da vidraçaria tenta renovar com o cookie. No suporte, isso trocaria o token de suporte pelo de uma sessão normal do mesmo navegador. No suporte, o 401 não renova e manda para `/plataforma`. Teste na Task 4.
5. **Entrar numa vidraçaria bloqueada, ou numa empresa sem o usuário oculto** (depois da limpeza dos testes). A bloqueada dá 400. A sem usuário ganha um na hora, e só um, mesmo com duas entradas ao mesmo tempo (índice único parcial). Teste na Task 2.

---

### Task 1: O usuário oculto de suporte

**Files:**
- Create: `backend/src/database/migrations/20270102_suporte_da_plataforma.ts`
- Create: `backend/src/modules/plataforma/usuarioDeSuporte.ts`
- Modify: `backend/src/modules/plataforma/cadastroDeEmpresa.ts`, `empresas.service.ts`, `backend/src/modules/users/users.service.ts`, `backend/src/shared/senhaFracaDoAdmin.ts`
- Test: `backend/src/modules/plataforma/__tests__/usuarioDeSuporte.test.ts`

**Interfaces:**
- Produces:
  - Migration `20270102_suporte_da_plataforma`:
    - `users.is_platform_support boolean not null default false` e o índice único parcial `users_um_suporte_por_empresa` em `(company_id) where is_platform_support`;
    - `audit_logs.support_by uuid null references platform_admins(id) on delete set null`;
    - tabela `platform_access_logs`:
      - `id uuid pk gen_random_uuid()`, `company_id uuid not null references companies on delete cascade`, `admin_id uuid null references platform_admins on delete set null`;
      - `started_at timestamptz not null default now()`, `expires_at timestamptz not null`, `ended_at timestamptz null`, `ip varchar(64) null`;
      - índice `(company_id, started_at)`;
      - RLS e a política `isolamento_empresa`, iguais às da `20261230_trava_por_empresa`;
    - insere o usuário de suporte em toda empresa que ainda não tem;
    - recria `app_usuario_para_login` e `app_usuario_por_id` com `AND NOT u.is_platform_support`, sem mudar a assinatura nem o retorno.
    - **down:**
      - volta as duas funções ao texto da `20261230_funcoes_sem_empresa`;
      - marca `deleted_at = now()` nos usuários de suporte, para não apagar linhas com referência;
      - apaga a tabela, a coluna `support_by`, o índice e a coluna `is_platform_support`.
  - `usuarioDeSuporte.ts`:
    - `NOME_DO_SUPORTE = 'Suporte da plataforma'`;
    - `emailDoSuporte(companyId: string): string`;
    - `garantirUsuarioDeSuporte(conn: Knex | Knex.Transaction, companyId: string): Promise<string>`:
      - devolve o id do usuário de suporte da empresa e cria se não houver;
      - usa `insert ... on conflict do nothing` no índice parcial e depois `select`;
      - quem chama já está no contexto da empresa.

- [ ] **Step 1: Testes que falham** (`usuarioDeSuporte.test.ts`, com `criarEmpresaDeTeste` e o painel da etapa 5):
  - `'a migration criou o suporte da empresa modelo'`: em `TEMPLATE_COMPANY_ID`, existe 1 usuário com `is_platform_support`, `role = 'ADMIN'` e `name = 'Suporte da plataforma'`.
  - `'o cadastro cria o usuário de suporte junto'`: depois de `POST /api/plataforma/empresas`, a empresa nova tem 1 usuário de suporte e 1 ADMIN.
  - `'garantir não duplica'`: duas chamadas de `garantirUsuarioDeSuporte` (uma delas com `Promise.all` de duas) devolvem o mesmo id, e a empresa tem 1 usuário de suporte.
  - `'o suporte não aparece na lista de usuários'`: `GET /api/users` com o token do ADMIN não traz o e-mail `suporte-...`.
  - `'editar ou apagar o suporte dá 404'`: `PUT` e `DELETE /api/users/<id do suporte>` dão 404.
  - `'o painel não conta o suporte'`: na lista do painel, a empresa de `criarEmpresaDeTeste` com suporte garantido mostra `usuarios: 1`.
  - `'o login normal não acha o suporte'`: `POST /api/auth/login` com o e-mail do suporte e qualquer senha dá 401 `'E-mail ou senha inválidos'`.
  - `'o aviso de senha fraca ignora o suporte'`: `avisarSenhaFracaDoAdmin()` não lança erro e não conta a empresa só por causa do suporte.
  - Com a trava ligada (`carregarComoUsuarioDoApp`): `GET /api/users` não traz o suporte, e o cadastro pelo painel cria o suporte.
- [ ] **Step 2: Rodar e ver falhar.** Run: `npx knex --knexfile src/knexfile.ts migrate:latest --env test && npx jest --runInBand src/modules/plataforma/__tests__/usuarioDeSuporte.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.**
  - Migration e `usuarioDeSuporte.ts`.
  - `cadastrarEmpresa` chama `garantirUsuarioDeSuporte(trx, id)` na mesma transação, antes do ADMIN.
  - `users.service` filtra `is_platform_support = false` em listar, buscar, editar e apagar.
  - `empresas.service` filtra na contagem de usuários e no último acesso.
  - `senhaFracaDoAdmin` filtra na consulta.
- [ ] **Step 4: Rodar.** Run: `npx jest --runInBand src/modules/plataforma src/modules/users src/modules/auth src/database src/shared`. Expected: PASS (`empresas.test` e a checagem da trava aceitam a tabela nova com `company_id` e RLS).
- [ ] **Step 5: Commit** `feat: usuário oculto de suporte em cada empresa`.

### Task 2: Entrar para suporte (backend)

**Files:**
- Create: `backend/src/modules/plataforma/acessoDeSuporte.ts`, `backend/src/middleware/suporte.ts`, `backend/src/modules/suporte/suporte.routes.ts`
- Modify: `backend/src/modules/plataforma/empresas.controller.ts`, `plataforma.routes.ts`, `backend/src/middleware/auth.ts`, `backend/src/shared/asyncContext.ts`, `backend/src/modules/auth/auth.service.ts`, `backend/src/modules/notifications/notifications.controller.ts`, `backend/src/app.ts`
- Test: `backend/src/modules/plataforma/__tests__/entrarParaSuporte.test.ts`

**Interfaces:**
- Consumes: `garantirUsuarioDeSuporte` (Task 1).
- Produces:
  - `entrarParaSuporte(companyId: string, adminId: string, ip: string | undefined): Promise<{ accessToken: string; user: UsuarioDaResposta & { suporte: true }; expiraEm: string }>` em `acessoDeSuporte.ts`:
    - 404 'Empresa não encontrada' para id inválido ou empresa apagada;
    - 400 'A vidraçaria está bloqueada. Desbloqueie para entrar.' para empresa bloqueada;
    - dentro de `runAsCompany(companyId)`: garante o suporte e grava o acesso com `expires_at = now() + 1 hora`;
    - token `jwt.sign({ userId, role: 'ADMIN', companyId, supportBy: adminId, acessoId }, JWT_SECRET, { expiresIn: '1h' })`.
  - `POST /api/plataforma/empresas/:id/suporte` responde 201 com o retorno acima.
  - `AuthRequest['user']` ganha `supportBy?: string; acessoId?: string`. `AppContext` ganha `supportBy?: string`.
  - `middleware/suporte.ts`: `acessoDeSuporteAberto(companyId: string, acessoId: string): Promise<boolean>`, em `runAsCompany` com `scoped('platform_access_logs')`.
    - No `authenticate`, um token com `supportBy` e acesso fechado dá 401 `{ error: 'O acesso de suporte terminou.' }`.
    - Com o acesso aberto, o `authenticate` põe `supportBy` no contexto.
    - A leitura do token aceita os dois campos.
    - O `authenticate` continua com complexidade ≤ 10: a checagem fica numa função.
  - `GET /api/auth/me` devolve `user.suporte: true` quando o token tem `supportBy`.
  - `refreshToken`: um refresh token com `supportBy` dá erro (401). Esse token nunca é emitido; a checagem é uma defesa.
  - `POST /api/notifications/subscribe` no suporte: 403 `{ error: 'O suporte não recebe notificações.' }`, sem gravar a inscrição. É o "não aparece nas notificações" da seção 7.7: nenhuma notificação vai para o navegador do Maicon pela vidraçaria.
  - `modules/suporte/suporte.routes.ts`, montado em `/api/suporte` com `authenticate`:
    - `POST /sair`: com `supportBy`, grava `ended_at = now()` no acesso e responde 204. Sem `supportBy`, responde 204 e não faz nada.
    - `GET /acessos`: os acessos da empresa dos últimos 30 dias, mais novo primeiro, `[{ id, inicio, fim, emAndamento }]`. `fim = ended_at ?? (expires_at se já passou) ?? null`, e `emAndamento = fim === null`.

- [ ] **Step 1: Testes que falham** (`entrarParaSuporte.test.ts`, com o admin da plataforma de `criarOuTrocarAdmin(email, nome, db)`):
  - `'entrar devolve um token de suporte de 1 hora'`: dá 201. O `jwt.decode` traz `supportBy` = id do admin, `companyId`, `acessoId` e `exp - iat = 3600`. A resposta não traz `Set-Cookie`.
  - `'o acesso fica registrado'`: a linha de `platform_access_logs` tem o admin, a empresa, `ended_at` nulo, `expires_at` cerca de 1 h depois de `started_at` e `ip` preenchido.
  - `'o token de suporte abre as rotas da empresa'`: `GET /api/clients` dá 200, e `GET /api/auth/me` dá `user.suporte: true` e `user.name: 'Suporte da plataforma'`.
  - `'sair do suporte encerra o token'`: `POST /api/suporte/sair` dá 204. Depois, `GET /api/clients` com o mesmo token dá 401 `'O acesso de suporte terminou.'`.
  - `'acesso vencido não abre'`: o teste muda `expires_at` para o passado no banco, e `GET /api/clients` dá 401.
  - `'vidraçaria bloqueada não deixa entrar'`: 400 com o texto fixo.
  - `'empresa sem o usuário de suporte ganha um na hora'`: o teste apaga o suporte e entra. Dá 201, e a empresa tem 1 suporte.
  - `'token de empresa não entra para suporte'`: o token do ADMIN da vidraçaria em `POST /api/plataforma/empresas/:id/suporte` dá 401.
  - `'a vidraçaria vê os acessos dos últimos 30 dias'`:
    - com o token do ADMIN da vidraçaria, `GET /api/suporte/acessos` traz o acesso encerrado, com `fim`;
    - um acesso de 31 dias atrás (gravado direto no banco) não aparece;
    - um acesso de outra empresa não aparece.
  - `'o suporte não se inscreve no push'`: `POST /api/notifications/subscribe` com o token de suporte dá 403, e `push_subscriptions` não ganha linha.
  - Com a trava ligada: entrar dá 201, e `GET /api/clients` com o token de suporte dá 200.
- [ ] **Step 2: Rodar e ver falhar.** Run: `npx jest --runInBand src/modules/plataforma/__tests__/entrarParaSuporte.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar.** Run: `npx jest --runInBand src/modules/plataforma src/modules/auth src/middleware src/__tests__/integration`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: entrar para suporte com registro e validade de 1 hora`.

### Task 3: Auditoria durante o suporte

**Files:**
- Modify: `backend/src/middleware/suporte.ts`, `backend/src/middleware/auth.ts`, `backend/src/middleware/audit.ts`, `backend/src/modules/audit/audit.service.ts`, `backend/src/shared/companyScope.ts` (ou um helper novo ao lado)
- Test: `backend/src/modules/plataforma/__tests__/auditoriaDoSuporte.test.ts`

**Interfaces:**
- Consumes: `supportBy` no contexto e no `req.user` (Task 2).
- Produces:
  - `marcaDeSuporte(): { support_by: string } | {}`: lê o contexto. `AuditService.logChange` e `auditMiddleware` espalham essa marca na linha que gravam.
  - `registrarGravacaoDoSuporte(req: AuthRequest, res: Response): void`:
    - o `authenticate` chama essa função quando o token tem `supportBy` e o método é POST, PUT, PATCH ou DELETE;
    - ela registra `res.on('finish')`, e ao terminar grava com `runAsCompany(companyId, async () => { await db('audit_logs').insert(...) })`:
      - `user_id`: o suporte;
      - `action`: o método;
      - `entity: 'suporte'`;
      - `entity_id`: o caminho sem query string;
      - `new_values`: `{ status: res.statusCode }`;
      - `ip_address`: `req.ip`;
      - `support_by` e `company_id`;
    - se a gravação falhar, só vai para o log (`logger.error`), e a resposta não muda.
  - `GET /api/audit` já devolve `*`: a coluna `support_by` aparece sem mudança.

- [ ] **Step 1: Testes que falham** (`auditoriaDoSuporte.test.ts`):
  - `'toda gravação no suporte vai para a auditoria'`:
    - com o token de suporte: `POST /api/clients` (cria), `PUT /api/clients/:id` e `DELETE /api/clients/:id`;
    - para cada um, existe linha em `audit_logs` com `entity = 'suporte'`, a `action`, `support_by` = admin e `company_id` da vidraçaria.
    - Esperar a gravação com uma busca repetida curta (até 2 s); não usar um `sleep` fixo.
  - `'gravação que falha também fica registrada'`: um `POST /api/clients` com corpo inválido, no suporte, gera linha com `new_values.status` 400.
  - `'leitura no suporte não grava auditoria'`: `GET /api/clients` não cria linha.
  - `'fora do suporte, nada muda'`: o mesmo `POST /api/clients` com o token do ADMIN não cria linha `entity = 'suporte'`, e nenhuma linha nova tem `support_by`.
  - `'a auditoria que já existia leva a marca'`: `PUT /api/budget-items/:id` (tem `auditMiddleware`) no suporte grava a linha de `budget_items` com `support_by`.
  - Com a trava ligada: `POST /api/clients` no suporte grava a linha.
- [ ] **Step 2: Rodar e ver falhar.** Run: `npx jest --runInBand src/modules/plataforma/__tests__/auditoriaDoSuporte.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar.** Run: `npx jest --runInBand src/modules/plataforma src/modules/audit src/middleware src/__tests__/integration`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: auditoria de toda gravação feita no suporte`.

### Task 4: Telas do suporte (frontend)

**Files:**
- Create: `frontend/src/components/layout/FaixaDeSuporte.tsx`, `frontend/src/components/dashboard/AcessosDoSuporte.tsx`
- Modify:
  - `frontend/src/pages/plataforma/EmpresasPage.tsx`: botão "Entrar para suporte" na linha ativa;
  - `frontend/src/stores/authStore.ts`: `suporte?: boolean` e `expiraEm?: string` no `User`. O `checkAuthSession` não renova na sessão de suporte; só chama `/auth/me` com o token atual e, se falhar, encerra;
  - `frontend/src/services/api.ts`: no 401 da sessão de suporte, não renova; limpa o `authStore` e faz `window.location.href = '/plataforma'`;
  - `frontend/src/components/layout/AppShell.tsx`: a faixa no topo;
  - `frontend/src/pages/dashboard/DashboardPage.tsx`: o aviso;
  - `frontend/src/pages/config/AuditPage.tsx`: a marca "Suporte" quando `support_by`.
- Test: `frontend/src/components/layout/__tests__/FaixaDeSuporte.test.tsx`, `frontend/src/components/dashboard/__tests__/AcessosDoSuporte.test.tsx`, e um teste novo em `frontend/src/pages/plataforma/__tests__/EmpresasPage.test.tsx`

**Interfaces:**
- Consumes: `POST /api/plataforma/empresas/:id/suporte`, `POST /api/suporte/sair`, `GET /api/suporte/acessos` (Task 2).
- Produces:
  - "Entrar para suporte":
    - `apiPlataforma.post('/empresas/<id>/suporte')`;
    - `useAuthStore.getState().setAuth({ ...user, suporte: true, expiraEm }, accessToken)`;
    - `window.open('/', '_blank')`.
  - "Sair do suporte":
    - `api.post('/suporte/sair')`, com erro ignorado;
    - limpa o `authStore` sem chamar `/auth/logout`, para não apagar o cookie de renovação de uma sessão normal;
    - vai para `/plataforma`.

- [ ] **Step 1: Testes que falham:**
  - `EmpresasPage`: `'entrar para suporte guarda a sessão e abre o sistema'`:
    - com `window.open` espiado, o clique chama `post('/empresas/e1/suporte')`;
    - o `authStore` fica com `user.suporte === true` e o token novo;
    - `window.open` é chamado com `'/'`;
    - a vidraçaria bloqueada não tem o botão.
  - `FaixaDeSuporte`:
    - `'mostra a faixa só na sessão de suporte'`: com `user.suporte` aparece "Suporte da plataforma acessando" e "até 15:00" (`expiraEm` fixo); sem a marca, nada aparece;
    - `'sair do suporte encerra e volta para o painel'`: o clique chama `api.post('/suporte/sair')`, o `authStore` fica sem usuário e a navegação vai para `/plataforma`.
  - `AcessosDoSuporte`:
    - `'lista os acessos dos últimos 30 dias'`: com 2 acessos (um encerrado, um em andamento), aparecem o título fixo, "até ..." e "em andamento";
    - `'sem acessos, não mostra nada'`.
  - Teste do `api.ts` (no `services/__tests__/`, como o `empresaBloqueada.test.ts`): `'no suporte, o 401 não renova e volta para o painel'`. Com `user.suporte`, um 401 não chama `/auth/refresh` e muda `window.location.href` para `/plataforma`.
- [ ] **Step 2: Rodar e ver falhar.** Run: `cd "/c/Users/11/OneDrive/Documentos/REPOSITORIOS/PROJETOS PESSOAIS/mudanças_github/vidracaria-app/frontend" && npx vitest run src/components src/pages/plataforma src/services`. Expected: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar.** Run: `npx vitest run && npx tsc --noEmit && npm run build`. Expected: PASS. Rodar `npx eslint` nos arquivos novos e mexidos: sem erro novo.
- [ ] **Step 5: Commit** `feat: faixa, aviso e botão do suporte`.

### Task 5: Dois ajustes na saúde

**Files:**
- Modify: `backend/src/modules/health/health.metrics.ts`, `health.service.ts`, `frontend/src/pages/plataforma/SaudePage.tsx`
- Test: `backend/src/modules/health/__tests__/health.metrics.test.ts`, `health.service.test.ts`, `frontend/src/pages/plataforma/__tests__/SaudePage.test.tsx` (novo)

**Interfaces:**
- Produces:
  - `recordRequest`: `isError = statusCode >= 500`;
  - `checkStorage` sem S3 configurado: `{ status: 'ok', response_ms: 0, detalhe: 'Arquivos no servidor (sem S3)' }`, sem `error`;
  - a `SaudePage` mostra o `detalhe` em texto cinza, e o `error` continua em vermelho.

- [ ] **Step 1: Testes que falham:**
  - `health.metrics.test`: `'4xx não conta como erro'`. Com `recordRequest(10, 200)`, `(10, 401)`, `(10, 403)` e `(10, 500)`, dá `error_rate_percentage` 25.
  - `health.service.test`: no teste de S3 não configurado, conferir também `res.error` indefinido e `res.detalhe` = 'Arquivos no servidor (sem S3)'.
  - `SaudePage.test`: `'arquivos sem S3 aparecem sem erro'`. Com `apiPlataforma.get` mockado e `storage: { status: 'ok', detalhe: 'Arquivos no servidor (sem S3)' }`, o texto aparece e não há elemento com a classe `text-red-700` no card.
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar.** Run: `npx jest --runInBand src/modules/health` (backend) e `npx vitest run src/pages/plataforma` (frontend). Expected: PASS.
- [ ] **Step 5: Commit** `fix: a saúde conta só erros 5xx e mostra arquivos sem S3 sem alarme`.

### Task 6: Remover as sequências globais

**Files:**
- Create: `backend/src/database/migrations/20270103_remover_sequencias_globais.ts`
- Modify:
  - `scripts/sql/limpar-dados-teste.sql`: saem as 3 linhas `ALTER SEQUENCE`;
  - `backend/src/database/scripts/__tests__/limparDadosTeste.test.ts`: a parte das sequências sai;
  - `backend/src/modules/budgets/__tests__/budgets.service.test.ts`: sai a linha `CREATE SEQUENCE IF NOT EXISTS budget_number_seq`.
- Test: `backend/src/database/__tests__/semSequenciasGlobais.test.ts`

**Interfaces:**
- Produces:
  - migration `up`: `DROP SEQUENCE IF EXISTS budget_number_seq, order_number_seq, client_code_seq`;
  - `down`: recria `budget_number_seq` e `order_number_seq` com `setval` no maior número + 1 de `budgets.number` e `work_orders.number`. O `client_code_seq` não volta: só existia em bancos antigos.

- [ ] **Step 1: Teste que falha** (`semSequenciasGlobais.test.ts`):
  - `'as sequências globais saíram'`: `select sequencename from pg_sequences where schemaname = 'public'` não traz nenhuma das 3.
  - `'orçamento, OS e cliente continuam numerados por empresa'`: criar um cliente, um orçamento e uma OS numa empresa de teste nova (pelos serviços, dentro de `runAsCompany`) dá número 1 e código 1.
- [ ] **Step 2: Rodar e ver falhar.** Antes da migration, a primeira falha.
- [ ] **Step 3: Implementar,** migrar o banco de teste e ajustar os 3 arquivos. Conferir com `grep -rn "budget_number_seq\|order_number_seq\|client_code_seq" backend/src scripts` que só sobram migrations antigas e esta.
- [ ] **Step 4: Rodar.** Run: `npx jest --runInBand src/database src/modules/budgets src/modules/orders src/modules/clients`. Expected: PASS. Testar o `down` e o `up` de novo no banco de teste: `npx knex --knexfile src/knexfile.ts migrate:down --env test` e depois `migrate:latest`.
- [ ] **Step 5: Commit** `feat: remove as sequências globais`.

### Task 7: Fechamento: suíte, README e PR

- [ ] **Step 1: Suíte inteira do backend.** Run: `npx jest --runInBand > ../.superpowers/sdd/2026-12-31-etapa-6-suporte-da-plataforma/suite-final.log 2>&1`, depois `tail -5` no log. Expected: todos passando.
- [ ] **Step 2: Lint e build.** `npx eslint . --ignore-pattern "dist/**"` no backend (≤ 58 avisos, 0 erros) e `npm run build` no frontend.
- [ ] **Step 3: README.**
  - Na seção "Painel da plataforma", entra "Entrar para suporte":
    - o acesso dura 1 hora;
    - fica registrado, e a vidraçaria vê os acessos no painel inicial;
    - toda gravação vai para a auditoria com a marca "Suporte";
    - "Sair do suporte" encerra;
    - use o painel numa janela anônima, porque a sessão de suporte usa o mesmo armazenamento do login das vidraçarias naquele navegador.
  - Os números da suíte.
- [ ] **Step 4: Commit** `docs: README da etapa 6`.
- [ ] **Step 5: PR** com os números reais, os testes que saíram ou mudaram, as decisões, o que não foi testado, os passos na VPS e o caminho de volta.

  Passos na VPS:
  ```bash
  cd /root/vidracaria-app
  git pull
  docker compose build backend frontend
  B=/root/backups-manuais/antes-etapa6-$(date +%Y%m%d_%H%M%S).dump
  docker exec vidracaria-db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$B" && chmod 600 "$B"
  docker exec -i vidracaria-db pg_restore -f /dev/null < "$B" && echo "backup inteiro"
  docker compose --profile tools run --rm migrate npm run knex -- migrate:list
  docker compose --profile tools run --rm migrate
  bash scripts/db-criar-usuario-app.sh
  docker compose up -d backend frontend
  sleep 20
  curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health
  docker compose logs --since 5m backend | grep -iE "erro|error" | tail -20
  ```
  Expected: 2 migrations pendentes antes, `Batch 11` com 2 migrations e `200`.

  Depois, no navegador:
  1. No painel, clique em "Entrar para suporte" na vidraçaria de teste. A aba nova deve abrir com a faixa.
  2. Grave algo (um cliente de teste) e confira a linha "Suporte" na tela de auditoria.
  3. Clique em "Sair do suporte".
  4. Entre como o dono da vidraçaria de teste e veja o aviso no painel inicial.

  Caminho de volta:
  1. `migrate:down` uma de cada vez, a mais nova primeiro: `20270103_remover_sequencias_globais` (recria as 2 sequências) e depois `20270102_suporte_da_plataforma` (os usuários de suporte ficam marcados como apagados).
  2. Voltar o código anterior e rodar `build` e `up -d`.

## Fora desta parte

- Os itens deixados para depois na etapa 5:
  - login das vidraçarias que diferencia maiúsculas no e-mail;
  - tempo de resposta do login do painel;
  - tokens do painel que continuam valendo depois da troca de senha pelo script;
  - CNPJ repetido ao mesmo tempo;
  - `/eu` sem uso no frontend;
  - limite de 72 bytes do bcrypt.
- Uma tela para editar a tabela inicial da empresa modelo. O suporte entra em qualquer empresa pelo id, mas o painel não lista a empresa modelo.
- Avisar a vidraçaria por e-mail ou notificação quando o suporte entra. O desenho pede só o aviso no painel inicial.
