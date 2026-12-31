# Etapa 5 — painel da plataforma: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O Maicon entra num painel próprio, vê as vidraçarias, cadastra uma nova (com a tabela inicial de preços copiada e um ADMIN com senha temporária) e bloqueia ou desbloqueia com motivo. A tela de saúde do sistema volta, dentro do painel.

**Architecture:**
- **Login da plataforma.** Tabela `platform_admins`, sem `company_id` e sem RLS. O usuário do app só pode ler essa tabela. O admin é criado por um script que roda no container `migrate`, que usa o superusuário do banco. `POST /api/plataforma/login` devolve um token `{ adminId, scope: 'platform' }` de 2 horas, sem renovação.
  - O middleware `autenticarPlataforma` só aceita esse token e confere se o admin ainda existe.
  - O `authenticate` das empresas recusa token de plataforma.
- **Rotas da plataforma** ficam em `/api/plataforma/*`. Para os totais de cada empresa, o código roda uma empresa por vez com `runAsCompany` (saída aceita pela seção 7.6). Não entra função `SECURITY DEFINER` nova.
- **Cadastro.** O código lê a tabela inicial da empresa modelo com `runAsCompany(TEMPLATE_COMPANY_ID)`. Depois grava tudo numa transação só, já na empresa nova: a empresa, o `company_settings`, as cópias com os ids novos e o ADMIN. Os contadores não precisam de linha: `shared/contadores.ts` cria a linha no primeiro número.
- **Senha temporária.** `users.must_change_password`. O token leva `trocarSenha: true`. Com ele, toda rota de empresa dá 403 `TROCAR_SENHA`, menos `/api/auth/me`, `/api/auth/logout` e `/api/auth/trocar-senha`.
- **Último acesso.** `users.last_login_at`, gravado no login e na renovação do token.
- **Frontend.** Rotas `/plataforma/login`, `/plataforma` (empresas) e `/plataforma/saude`, com cliente HTTP e store próprios. O token da plataforma fica no `sessionStorage`: fechar a aba sai do painel.

**Tech Stack:** Express 4, Knex 3.2.10, Postgres 16 com RLS, zod, bcrypt, jsonwebtoken, Jest com banco real e supertest, React + Vitest.

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md`:
- 7.1: empresa modelo;
- 7.5: Backup e saúde do sistema;
- 7.6: Admin da plataforma;
- 9: Plataforma;
- 10: etapa 5.

**Base:** a etapa 4 está na `main` (`7ff007f`).

**Branch:** `feat/etapa-5-painel-da-plataforma`, a partir da `main`.

## Global Constraints

Verbatim da seção 7.6:
- "Tabela nova `platform_admins` (`id`, `name`, `email`, `password_hash`, `created_at`). Sem `company_id`. Login em `/plataforma/login`, com token próprio (`scope: 'platform'`), que não serve nas rotas das empresas."
- "O primeiro admin da plataforma é criado por um script rodado na VPS (como `db-criar-usuario-app.sh`). Não há tela para criar outros."
- "**Lista de empresas:** nome, CNPJ, status, número de usuários, orçamentos e OS, data do último acesso."
- "**Cadastrar vidraçaria:** nome, CNPJ, nome e e-mail do dono. Numa transação só, o sistema cria a empresa, a linha de `company_settings`, os contadores, uma cópia da tabela inicial da empresa modelo (`glass_prices`, `accessories`, `labor_prices`, `product_templates` com `template_items`, `budget_examples`, `system_parameters`), o usuário de suporte oculto e o usuário ADMIN da empresa."
- "Na cópia, as referências entre tabelas (`template_items` → acessórios e vidros, `budget_examples` → modelos e vidros) apontam para as cópias novas, não para as da empresa modelo."
- "A senha temporária aparece uma vez só para o Maicon, e o usuário é obrigado a trocá-la no primeiro login."
- "**Bloquear e desbloquear:** com motivo. Empresa bloqueada não consegue fazer login. Quem já está logado recebe 403 com a mensagem "Acesso suspenso. Fale com o suporte." na próxima requisição. Os dados continuam guardados."
- "Rotas da plataforma. Ficam em `/api/plataforma/*`." "Não é aceitável dar `BYPASSRLS` ao usuário do app."

Da seção 7.1: a empresa modelo "não aparece na lista de clientes do painel [...] e não pode ser bloqueada nem apagada".

Da seção 9: "token da plataforma não abre rotas de empresa e vice-versa. Empresa bloqueada não entra."

E também:
- Cada migration tem um `down` que funciona.
- A suíte de hoje continua passando: backend 107 suítes / 849 testes, frontend 8 arquivos / 52 testes. Um teste só muda ou sai quando a regra que ele prova muda ou sai, e o PR diz qual.
- `eslint` do backend com no máximo 58 avisos.
- Nenhuma senha em log, commit, PR ou arquivo. A senha temporária só aparece na resposta do cadastro e na saída do script.
- Português simples em mensagens, comentários e PR.

## Review Focus

1. **Referência da cópia que aponta para linha apagada ou de fora.** Um `template_items.product_id` ou um `default_glass_id` pode apontar para uma linha apagada (`deleted_at`) ou inexistente da empresa modelo. A cópia nunca guarda um id da empresa modelo: o item sem produto copiado fica de fora, e o `default_glass_id` vira nulo. Teste na Task 4.
2. **Token trocado de lado.** Token de plataforma numa rota de empresa dá 401, e token de empresa numa rota da plataforma também. Token de plataforma de um admin que não existe mais dá 401. Teste na Task 1.
3. **E-mail do dono com maiúsculas ou espaços, já em uso.** `" Dono@X.com "` é gravado como `dono@x.com`. Se já existe, a resposta é 409 e nada é criado (nem a empresa). Teste na Task 4.
4. **Sessão aberta numa empresa que acabou de ser bloqueada.** A próxima requisição dá 403 "Acesso suspenso. Fale com o suporte.". A empresa modelo não pode ser bloqueada (400). Teste na Task 3.
5. **Token velho depois de trocar a senha.** O token com `trocarSenha` continua barrado. A resposta da troca traz um token novo sem a marca, e a renovação também passa a vir sem ela. Teste na Task 5.

## Decisão que muda o desenho (pedir o ok do Maicon)

O desenho manda o backup "para o painel da plataforma". O backup de hoje do app (`BackupService`) roda `pg_dump` com o usuário do app. Com a trava ligada, isso não serve:
- o `pg_dump` falha, porque roda com `row_security = off`;
- o caminho de reserva em JSON lê 0 linhas das tabelas com empresa e grava um backup vazio sem avisar.

Dar ao backend a senha do superusuário seria pior.

**Proposta:**
- O backup do app sai: rotas `/api/maintenance/*`, `BackupService`, tela, `useBackup`, `BackupStatusCard`, `backupService.ts`, o volume `app_backups` do backend e os testes `backup.controller.test` e `backup.service.test`.
- O backup fica só no `db-backup` do compose, que já roda às 02:00 com o superusuário e guarda 14 dias. O README diz como listar os dumps na VPS.
- A saúde do sistema perde a parte "backup" e vai para o painel.

## Fora desta parte

- **Suporte** (etapa 6): o usuário oculto "Suporte da plataforma", entrar na empresa, `platform_access_logs`, auditoria e faixa. O cadastro desta etapa **não** cria o usuário de suporte. A etapa 6 cria esse usuário para todas as empresas, as novas e as que já existem.
- **Apagar empresa:** fora do desenho.
- **Trocar a senha do admin da plataforma pela tela:** basta rodar o script de novo, que troca a senha.

---

### Task 1: Login da plataforma e token separado

**Files:**
- Create: `backend/src/database/migrations/20270101_admins_da_plataforma.ts`
- Create: `backend/src/database/scripts/criarAdminDaPlataforma.ts`
- Create: `backend/src/modules/plataforma/plataforma.auth.ts` (serviço do login e middleware)
- Create: `backend/src/modules/plataforma/plataforma.routes.ts`
- Modify: `backend/src/app.ts` (monta `/api/plataforma` antes do `app.use('/api', budgetImagesRoutes)`)
- Modify: `backend/src/middleware/auth.ts` (recusa `scope: 'platform'`)
- Modify: `backend/src/middleware/rateLimit.ts` (`loginPlataformaRateLimiter`: 10 tentativas erradas em 30 minutos, prefixo `rl:plataforma:`, com `withTestBypass`)
- Modify: `scripts/db-criar-usuario-app.sh` (depois do `GRANT ... ON ALL TABLES`, `REVOKE INSERT, UPDATE, DELETE ON platform_admins FROM $APP_USER`)
- Delete: `backend/src/middleware/somentePlataforma.ts` (substituído por `autenticarPlataforma`)
- Test: `backend/src/modules/plataforma/__tests__/loginDaPlataforma.test.ts`, `backend/src/database/__tests__/criarAdminDaPlataforma.test.ts`

**Interfaces:**
- Produces:
  - `autenticarPlataforma(req, res, next)`: põe `req.admin = { adminId: string }` ou responde 401 `{ error: 'Token inválido ou expirado' }`.
  - `type PlataformaRequest = Request & { admin?: { adminId: string } }`.
  - `plataformaRouter`, montado em `/api/plataforma`. As Tasks 2–4 acrescentam rotas nele, sempre depois de `router.use(autenticarPlataforma)`. Só o `/login` vem antes.
  - `criarOuTrocarAdmin(email: string, nome: string): Promise<{ criado: boolean; senha: string }>`.

Regras:
- A migration cria `platform_admins`:
  - `id` uuid pk com `gen_random_uuid()`;
  - `name` varchar(120) not null;
  - `email` varchar(255) not null unique, guardado em minúsculas;
  - `password_hash` varchar(255) not null;
  - `created_at` timestamptz default now().
- Depois, com guarda por `pg_roles`: `REVOKE INSERT, UPDATE, DELETE ON platform_admins FROM vidracaria_app`. O `down` apaga a tabela.
- O script:
  - pega `--email` e `--nome` dos argumentos;
  - gera a senha com `crypto.randomBytes(12).toString('base64url')` (16 caracteres);
  - grava o hash com bcrypt, custo 12;
  - se o e-mail já existe, troca só a senha e o nome;
  - imprime `Senha: <senha>` uma vez, e não grava a senha em lugar nenhum.
- O comando do script fica no comentário do topo:
  `docker compose --profile tools run --rm migrate node dist/database/scripts/criarAdminDaPlataforma.js --email <e-mail> --nome "<nome>"`
- O login:
  - corpo `{ email, password }` (zod), e-mail com `trim().toLowerCase()`;
  - erro de e-mail e erro de senha dão o mesmo 401 `{ error: 'E-mail ou senha inválidos' }`;
  - sucesso dá 200 `{ token, admin: { id, name, email } }`;
  - o token é `jwt.sign({ adminId, scope: 'platform' }, JWT_SECRET, { expiresIn: '2h' })`.

- [ ] **Step 1: Testes que falham** (`loginDaPlataforma.test.ts`, com um admin criado no `beforeAll` por `criarOuTrocarAdmin`):
  - `'login com senha certa devolve token de plataforma'`: 200, e `jwt.decode(token)` tem `scope: 'platform'`, `adminId`, sem `companyId`.
  - `'senha errada e e-mail desconhecido dão a mesma resposta'`: os dois dão 401 com `{ error: 'E-mail ou senha inválidos' }`.
  - `'token da plataforma não abre rota de empresa'`: `GET /api/clients` com o token dá 401.
  - `'token de empresa não abre rota da plataforma'`: `GET /api/plataforma/empresas` com o token de `criarEmpresaDeTeste` dá 401. A rota responde 401 mesmo antes da Task 3, porque o middleware vem antes.
  - `'token de um admin apagado não vale'`: apaga a linha e `GET /api/plataforma/empresas` dá 401.
  - `'o usuário do app não grava em platform_admins'`: com `conexaoComoUsuarioDoApp()`, `insert` rejeita com `permission denied`, e `select` funciona.
- [ ] **Step 2: Rodar e ver falhar.** Run: `npx jest --runInBand src/modules/plataforma`. Expected: FAIL (o módulo não existe).
- [ ] **Step 3: Teste do script** (`criarAdminDaPlataforma.test.ts`):
  - `'cria o admin e devolve a senha uma vez'`: `criado: true`, senha com 16 caracteres, e `bcrypt.compare` com o hash do banco dá true.
  - `'rodar de novo troca a senha e não duplica'`: `criado: false`, senha diferente, ainda 1 linha.
  - `'e-mail é guardado em minúsculas'`.
  Rodar e ver falhar.
- [ ] **Step 4: Implementar** a migration, o script, o login, o middleware, o rate limiter e o REVOKE no `db-criar-usuario-app.sh`. Rodar `migrate:latest --env test`.
  - Trocar `somentePlataforma` por `autenticarPlataforma` em `backup.routes.ts` e `health.routes.ts`. A Task 2 mexe nesses arquivos de novo.
  - Ajustar `somenteDaPlataforma.test.ts` para o token de plataforma real: ADMIN de empresa → 404 vira 401. É regra mais rígida; anotar no ledger.
- [ ] **Step 5: Rodar.** Run: `npx jest --runInBand src/modules/plataforma src/database/__tests__/criarAdminDaPlataforma.test.ts src/modules/maintenance src/modules/health src/__tests__/integration/controllers`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: login da plataforma com token próprio`.

### Task 2: Saúde no painel e fim do backup do app

Depende do ok do Maicon na seção "Decisão que muda o desenho". Sem esse ok, esta task só troca as rotas de lugar e mantém o backup.

**Files:**
- Modify: `backend/src/modules/plataforma/plataforma.routes.ts` (`GET /saude` → `healthController.getDetailedHealth`; `GET /saude/metricas` → `healthController.getMetrics`)
- Modify: `backend/src/modules/health/health.routes.ts` (fica só o `GET /` público)
- Modify: `backend/src/modules/health/health.service.ts` (sai a parte `BackupService.checkHealth()` e o campo de backup da resposta)
- Modify: `backend/src/app.ts` (sai `app.use('/api/maintenance', ...)`)
- Modify: `docker-compose.yml` (sai `app_backups:/app/backups` do backend e o volume `app_backups`)
- Delete: `backend/src/modules/maintenance/` inteiro (rotas, controller, serviço e os 3 testes). Sai também `backend/scripts/backup.sh`, se `grep -rn "backup.sh"` não achar outro uso fora do `backup.service.ts`.
- Modify: testes de `src/modules/health/__tests__`, `gdprControllers.test.ts` e `visitsBackupControllers.test.ts`
- Test: `backend/src/modules/plataforma/__tests__/saudeNoPainel.test.ts`

- [ ] **Step 1: Testes que falham** (`saudeNoPainel.test.ts`):
  - `'o admin da plataforma vê a saúde detalhada'`: `GET /api/plataforma/saude` com o token de plataforma dá 200 e tem `database`.
  - `'e as métricas'`: `GET /api/plataforma/saude/metricas` dá 200.
  - `'ADMIN de empresa não vê'`: as duas rotas dão 401 com o token de empresa.
  - `'as rotas antigas não existem mais'`: `GET /health/detailed` com o token de plataforma dá 404, e `POST /api/maintenance/backup` com o token de plataforma dá 401 ou 404, nunca 2xx.
- [ ] **Step 2: Rodar e ver falhar.** Run: `npx jest --runInBand src/modules/plataforma/__tests__/saudeNoPainel.test.ts`. Expected: FAIL (`/api/plataforma/saude` dá 404).
- [ ] **Step 3: Implementar.** Ajustar os testes de saúde que esperavam o campo de backup, e os de `gdprControllers` e `visitsBackupControllers` que chamavam as rotas antigas (a regra continua: empresa não vê). Anotar no ledger cada teste que saiu ou mudou.
- [ ] **Step 4: Rodar.** Run: `npx jest --runInBand src/modules/plataforma src/modules/health src/__tests__/integration/controllers && npx tsc --noEmit`. Expected: PASS, tsc sem erro.
- [ ] **Step 5: Commit** `feat: saúde do sistema no painel; o backup fica só no db-backup`.

### Task 3: Lista de empresas, último acesso e bloqueio

**Files:**
- Create: `backend/src/database/migrations/20270101_usuarios_ultimo_acesso_e_troca_de_senha.ts` (`users.last_login_at` timestamptz nulo; `users.must_change_password` boolean not null default false; o `down` tira as duas)
- Create: `backend/src/modules/plataforma/empresas.service.ts`, `backend/src/modules/plataforma/empresas.controller.ts`, `backend/src/modules/plataforma/empresas.schema.ts`
- Modify: `backend/src/modules/plataforma/plataforma.routes.ts`
- Modify: `backend/src/modules/auth/auth.service.ts` (grava `last_login_at` no login e no refresh, com `runAsCompany(user.company_id, ...)`, depois da senha certa e da empresa ativa)
- Test: `backend/src/modules/plataforma/__tests__/empresasDoPainel.test.ts`

**Interfaces:**
- Produces:
  - `type EmpresaDoPainel = { id: string; nome: string; cnpj: string | null; status: 'ATIVA' | 'BLOQUEADA'; motivoDoBloqueio: string | null; usuarios: number; orcamentos: number; ordensDeServico: number; ultimoAcesso: string | null }`.
  - `listarEmpresas(): Promise<EmpresaDoPainel[]>`: ordenadas por nome, sem a empresa modelo e sem as apagadas. Conta só as linhas com `deleted_at` nulo em `users`, `budgets` e `work_orders`. `ultimoAcesso` é o maior `last_login_at` dos usuários. Os totais vêm de um `runAsCompany` por empresa.
  - `bloquear(id: string, motivo: string)` e `desbloquear(id: string)`: devolvem `EmpresaDoPainel`.
- Rotas:
  - `GET /api/plataforma/empresas`;
  - `POST /api/plataforma/empresas/:id/bloquear` com `{ motivo }`: zod, `trim`, 3 a 500 caracteres; fora disso, 400;
  - `POST /api/plataforma/empresas/:id/desbloquear`.
- Erros:
  - id que não é UUID, ou empresa que não existe ou foi apagada: 404 `{ error: 'Empresa não encontrada' }`;
  - empresa modelo: 400 `{ error: 'A empresa modelo não pode ser bloqueada' }`.

- [ ] **Step 1: Testes que falham** (duas empresas de teste A e B):
  - `'lista as empresas com os totais de cada uma'`: A com 2 orçamentos e B com 0. A linha de A tem `orcamentos: 2` e a de B, `orcamentos: 0`.
  - `'a empresa modelo não aparece na lista'`.
  - `'o último acesso muda quando alguém entra'`: `POST /api/auth/login` de um usuário de A, e depois `ultimoAcesso` de A não é nulo.
  - `'bloquear com motivo e a sessão aberta recebe 403'`: bloqueia A. `GET /api/clients` com o token de A dá 403 `{ error: 'Acesso suspenso. Fale com o suporte.' }`, e o login de A também dá 403. O token de B continua dando 200.
  - `'desbloquear devolve o acesso e limpa o motivo'`.
  - `'motivo vazio dá 400'`; `'a empresa modelo não pode ser bloqueada'` (400); `'id torto dá 404'`.
  - `'os totais saem certos com a trava ligada'`: `carregarComoUsuarioDoApp` do app e a lista com os mesmos números.
- [ ] **Step 2: Rodar e ver falhar.** Run: `npx jest --runInBand src/modules/plataforma/__tests__/empresasDoPainel.test.ts`. Expected: FAIL (404 nas rotas).
- [ ] **Step 3: Implementar.** Rodar `migrate:latest --env test`.
- [ ] **Step 4: Rodar.** Run: `npx jest --runInBand src/modules/plataforma src/modules/auth src/database/__tests__`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: lista de empresas e bloqueio no painel`.

### Task 4: Cadastrar vidraçaria com a tabela inicial

**Files:**
- Create: `backend/src/modules/plataforma/cadastroDeEmpresa.ts`
- Modify: `empresas.schema.ts`, `empresas.controller.ts`, `plataforma.routes.ts`
- Test: `backend/src/modules/plataforma/__tests__/cadastroDeEmpresa.test.ts`

**Interfaces:**
- Produces:
  - `cadastrarEmpresa(dados: { nome: string; cnpj?: string; dono: { nome: string; email: string } }): Promise<{ empresa: { id: string; nome: string }; admin: { email: string; senhaTemporaria: string } }>`;
  - `copiarTabelaInicial(trx: Knex.Transaction, origem: TabelaInicial): Promise<void>`, exportada para o teste de falha no meio;
  - `lerTabelaInicial(): Promise<TabelaInicial>`.
- Rota `POST /api/plataforma/empresas` → 201 com o retorno de `cadastrarEmpresa`.
- Schema (zod):
  - `nome`: trim, 2 a 120;
  - `cnpj`: opcional; tira tudo que não é dígito; precisa ficar com 14 dígitos; grava só os dígitos;
  - `dono.nome`: trim, 2 a 120;
  - `dono.email`: trim, minúsculas, e-mail válido.
- Erros:
  - e-mail em uso (`app_email_em_uso(email, null)`): 409 `{ error: 'Este e-mail já está em uso' }`;
  - CNPJ já usado por outra empresa não apagada: 409 `{ error: 'Já existe uma vidraçaria com este CNPJ' }`.
  - Nos dois casos, nada é criado.

Regras da cópia:
- Ler da empresa modelo só as linhas com `deleted_at` nulo (`system_parameters` não tem `deleted_at`).
- Para cada linha, um `id` novo, com um mapa `idAntigo → idNovo` por tabela.
- Ordem: `glass_prices`, `accessories`, `labor_prices`, `product_templates` (`default_glass_id` pelo mapa de vidros, ou nulo), `template_items`, `budget_examples`, `system_parameters`.
- `template_items`:
  - `template_id` pelo mapa de modelos;
  - `product_id` pelo mapa do `item_type`: `VIDRO` → vidros, `ACESSORIO` → acessórios, `MAO_DE_OBRA` → mão de obra;
  - item sem modelo ou sem produto no mapa fica de fora.
- `budget_examples`: `template_id` pelo mapa, e sem modelo fica de fora; `default_glass_id` pelo mapa, ou nulo.
- `company_settings`: uma linha nova com o nome e o CNPJ da empresa. Os nomes das colunas estão na migration `003_add_config_tables`. Nada da empresa modelo é copiado para ela.
- O ADMIN:
  - `role: 'ADMIN'`, `must_change_password: true`;
  - senha `crypto.randomBytes(9).toString('base64url')` (12 caracteres), hash bcrypt custo 12.
- Tudo dentro de `runAsCompany(novaEmpresaId, () => db.transaction(...))`. O `insert` em `companies` (sem RLS) vem primeiro, na mesma transação.

- [ ] **Step 1: Testes que falham.** O `beforeAll` põe na empresa modelo:
  - 1 vidro ativo e 1 apagado;
  - 1 acessório, 1 mão de obra;
  - 1 modelo com 3 itens: 1 vidro, 1 acessório, 1 apontando para o vidro apagado;
  - 1 exemplo de orçamento;
  - 1 parâmetro.

  O `afterAll` apaga o que o teste criou na empresa modelo.

  Testes:
  - `'cadastra a empresa com ADMIN e senha temporária'`: 201. Com `senhaTemporaria`, `POST /api/auth/login` dá 200 e `precisaTrocarSenha: true` (a Task 5 cria o campo; até lá, conferir `must_change_password` no banco).
  - `'copia a tabela inicial com ids novos'`: a empresa nova tem 1 vidro, 1 acessório, 1 mão de obra, 1 modelo com 2 itens, 1 exemplo e 1 parâmetro.
  - `'nenhuma referência da cópia aponta para a empresa modelo'`: todo `product_id`, `template_id` e `default_glass_id` da empresa nova existe na própria empresa nova.
  - `'a empresa modelo não muda'`: as contagens da modelo são as mesmas antes e depois.
  - `'e-mail com maiúsculas e espaços é guardado limpo'`.
  - `'e-mail em uso dá 409 e não cria nada'`: o total de `companies` não muda.
  - `'CNPJ repetido dá 409'`; `'CNPJ com 13 dígitos dá 400'`.
  - `'se a cópia falha no meio, nada fica'`: `jest.spyOn(cadastro, 'copiarTabelaInicial').mockRejectedValueOnce(new Error('falha'))`; dá 500 e o total de `companies` e de `users` não muda.
  - `'funciona com a trava ligada'`: `carregarComoUsuarioDoApp` do app e o cadastro dá 201.
  - `'a empresa nova aparece na lista com zero orçamentos e 1 usuário'`.
- [ ] **Step 2: Rodar e ver falhar.** Run: `npx jest --runInBand src/modules/plataforma/__tests__/cadastroDeEmpresa.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implementar.** Para o `spyOn` pegar, `cadastrarEmpresa` chama `copiarTabelaInicial` pelo objeto exportado do módulo.
- [ ] **Step 4: Rodar.** Run: `npx jest --runInBand src/modules/plataforma`. Expected: PASS.
- [ ] **Step 5: Commit** `feat: cadastro de vidraçaria com a tabela inicial copiada`.

### Task 5: Troca obrigatória da senha temporária

**Files:**
- Modify: `backend/src/modules/auth/auth.service.ts`, `auth.controller.ts`, `auth.routes.ts`, `auth.schema.ts`
- Modify: `backend/src/middleware/auth.ts`
- Create: `frontend/src/pages/auth/TrocarSenhaPage.tsx`
- Modify: `frontend/src/App.tsx` (rota `/trocar-senha`), `frontend/src/stores/authStore.ts` (`precisaTrocarSenha?: boolean` no `User`), `frontend/src/pages/auth/LoginPage.tsx`, `frontend/src/services/api.ts`, e o `PrivateRoute` (manda para `/trocar-senha` quando `user.precisaTrocarSenha`)
- Test: `backend/src/modules/auth/__tests__/trocarSenha.test.ts`, `frontend/src/pages/auth/__tests__/TrocarSenhaPage.test.tsx`

**Interfaces:**
- Login, refresh e `/me`:
  - leem `must_change_password` com `runAsCompany(user.company_id, ...)`;
  - o login e o `/me` devolvem `user.precisaTrocarSenha: boolean`;
  - os tokens de acesso e de renovação levam `trocarSenha: true` só quando a flag está ligada.
- `authenticate`: token com `trocarSenha: true` e `req.originalUrl` fora de `/api/auth/me`, `/api/auth/logout` e `/api/auth/trocar-senha` dá 403 `{ error: 'Troque a senha para continuar.', code: 'TROCAR_SENHA' }`.
- `POST /api/auth/trocar-senha`:
  - corpo `{ senhaAtual, senhaNova }`, com `senhaNova` de 8 a 72 caracteres e diferente da atual;
  - senha atual errada: 400 `{ error: 'Senha atual incorreta' }`;
  - sucesso: grava o hash, desliga a flag e responde 200 `{ accessToken, user }` com o cookie `refreshToken` novo, como o login.
  - Fica aberta para qualquer usuário logado, não só para quem precisa trocar.
- Frontend:
  - depois do login com `precisaTrocarSenha`, vai para `/trocar-senha`;
  - o interceptor do `api.ts`, num 403 com `code === 'TROCAR_SENHA'`, faz `window.location.href = '/trocar-senha'`;
  - a página tem os campos "Senha atual", "Nova senha" e "Repita a nova senha" e o botão "Trocar senha";
  - se as duas novas não batem, mostra "As senhas não são iguais" sem enviar;
  - no sucesso, chama `setAuth` com o token novo e vai para `/`.

- [ ] **Step 1: Testes do backend que falham** (ADMIN criado pelo cadastro da Task 4, ou um usuário com a flag ligada no banco):
  - `'com a senha temporária, as rotas da empresa dão 403 TROCAR_SENHA'`: `GET /api/clients` dá 403, e `GET /api/auth/me` dá 200 com `precisaTrocarSenha: true`.
  - `'trocar a senha libera o acesso'`: com o `accessToken` novo, `GET /api/clients` dá 200, e o login com a senha nova dá `precisaTrocarSenha: false`.
  - `'o token antigo continua barrado'`: o token de antes da troca ainda dá 403.
  - `'a renovação depois da troca vem sem a marca'`: `POST /api/auth/refresh` com o cookie novo, e o `jwt.decode` não tem `trocarSenha`.
  - `'senha atual errada dá 400'`; `'senha nova curta dá 400'`; `'senha nova igual à atual dá 400'`.
  - `'usuário sem a flag não é barrado'`: o token de `criarEmpresaDeTeste` em `GET /api/clients` dá 200.
- [ ] **Step 2: Rodar e ver falhar.** Run: `npx jest --runInBand src/modules/auth`. Expected: FAIL.
- [ ] **Step 3: Implementar o backend.** Rodar: `npx jest --runInBand src/modules/auth src/modules/plataforma src/__tests__/integration`. Expected: PASS.
- [ ] **Step 4: Teste do frontend que falha** (`TrocarSenhaPage.test.tsx`, com `api.post` mockado):
  - `'envia a senha atual e a nova'`;
  - `'senhas diferentes não enviam'`: mostra "As senhas não são iguais" e `api.post` não é chamado;
  - `'erro do servidor aparece na tela'`.
  Rodar com `cd /c/.../frontend && npx vitest run src/pages/auth` e ver falhar.
- [ ] **Step 5: Implementar o frontend.** Rodar: `npx vitest run src/pages/auth && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: troca obrigatória da senha temporária`.

### Task 6: As telas do painel

**Files:**
- Create: `frontend/src/services/apiPlataforma.ts` (axios com `baseURL: '/api/plataforma'`; põe o token do `plataformaStore`; num 401 de qualquer rota menos `/login`, faz `sair()` e `window.location.href = '/plataforma/login'`)
- Create: `frontend/src/stores/plataformaStore.ts` (zustand `persist` com `createJSONStorage(() => sessionStorage)`, nome `plataforma`; estado `{ token: string | null; admin: { id; name; email } | null }`; ações `entrar(token, admin)` e `sair()`)
- Create: `frontend/src/pages/plataforma/LoginPlataformaPage.tsx`, `PlataformaLayout.tsx`, `EmpresasPage.tsx`, `CadastrarEmpresaModal.tsx`, `BloquearEmpresaModal.tsx`, `SaudePage.tsx` (o `HealthPage` de hoje movido, usando `apiPlataforma.get('/saude')` e `'/saude/metricas'`, sem a parte de backup)
- Modify: `frontend/src/App.tsx`:
  - `/plataforma/login`;
  - `/plataforma` com `PlataformaLayout` e as filhas `index` → `EmpresasPage` e `saude` → `SaudePage`;
  - sem token, as filhas mandam para `/plataforma/login`.
- Delete: `frontend/src/pages/config/BackupPage.tsx`, `pages/config/HealthPage.tsx`, `services/backupService.ts`, `hooks/useBackup.ts`, `components/backup/BackupStatusCard.tsx` (só se a Task 2 tirou o backup)
- Test: `frontend/src/pages/plataforma/__tests__/EmpresasPage.test.tsx`, `frontend/src/pages/plataforma/__tests__/LoginPlataformaPage.test.tsx`

Textos fixos:
- **Login:** título "Painel da plataforma", campos "E-mail" e "Senha", botão "Entrar".
- **Layout:** links "Vidraçarias", "Saúde do sistema" e "Sair".
- **Tabela:** colunas "Vidraçaria", "CNPJ", "Situação" ("Ativa" / "Bloqueada" com o motivo embaixo), "Usuários", "Orçamentos", "OS" e "Último acesso" (data e hora em pt-BR, ou "Nunca").
- **Botões da linha:** "Bloquear" na empresa ativa, "Desbloquear" na bloqueada.
- **Cadastro:**
  - botão "Cadastrar vidraçaria";
  - o modal tem "Nome da vidraçaria", "CNPJ (opcional)", "Nome do dono", "E-mail do dono" e o botão "Cadastrar";
  - no sucesso, o modal troca o formulário por: "Vidraçaria cadastrada. Passe estes dados ao dono. A senha aparece só agora." Embaixo vêm o e-mail, a senha temporária e o botão "Copiar".
- **Bloqueio:** campo "Motivo" e botão "Bloquear".
- **Lista vazia:** "Nenhuma vidraçaria cadastrada ainda."

- [ ] **Step 1: Testes que falham** (`apiPlataforma` mockado):
  - `'mostra as vidraçarias com os totais'`: 2 linhas, "Bloqueada" com o motivo, "Nunca" no último acesso nulo.
  - `'cadastrar mostra a senha temporária uma vez'`: depois do POST, o texto da senha aparece. Fechar o modal e abrir de novo mostra o formulário vazio, sem a senha.
  - `'bloquear pede motivo'`: sem motivo, o botão não envia; com motivo, chama `post('/empresas/<id>/bloquear', { motivo })`.
  - `'lista vazia mostra o aviso'`.
  - `'login guarda o token e vai para o painel'` (`LoginPlataformaPage.test.tsx`).
- [ ] **Step 2: Rodar e ver falhar.** Run: `cd "/c/Users/11/OneDrive/Documentos/REPOSITORIOS/PROJETOS PESSOAIS/mudanças_github/vidracaria-app/frontend" && npx vitest run src/pages/plataforma`. Expected: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar.** Run: `npx vitest run && npx tsc --noEmit && npm run build`. Expected: tudo passa. Se a `landing.test.tsx` estourar 5 s, rodar sozinha e anotar.
- [ ] **Step 5: Commit** `feat: telas do painel da plataforma`.

### Task 7: Fechamento: suíte, README e PR

- [ ] **Step 1: Suíte inteira do backend.** Run: `npx jest --runInBand > ../.superpowers/sdd/2026-12-31-etapa-5-painel-da-plataforma/suite-final.log 2>&1; tail -5` no log. Expected: `Tests:` todos passando.
- [ ] **Step 2: Lint e build.** Run: `npx eslint . --ignore-pattern "dist/**"` (backend, ≤ 58 avisos, 0 erros) e `npm run build` (frontend). Expected: passa.
- [ ] **Step 3: README.**
  - Seção "Painel da plataforma": como criar o admin (o comando do script), o endereço `/plataforma/login`, o que o painel faz e a senha temporária do dono.
  - Seção de backup: só o `db-backup`, e como listar os dumps:
    `docker run --rm -v vidracaria_backups:/b alpine ls -la /b`
    (conferir o nome do volume com `docker volume ls` no README).
  - Atualizar os números da suíte com os da Step 1.
- [ ] **Step 4: Commit** `docs: README da etapa 5`.
- [ ] **Step 5: PR.** O texto do PR traz:
  - os números reais;
  - os testes que saíram ou mudaram (do ledger);
  - as decisões e os itens deixados para depois;
  - o que não foi testado;
  - os passos na VPS e o caminho de volta.

  Passos na VPS:
  ```bash
  cd /root/vidracaria-app
  git pull
  docker compose build backend frontend
  B=/root/backups-manuais/antes-etapa5-$(date +%Y%m%d_%H%M%S).dump
  docker exec vidracaria-db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$B" && chmod 600 "$B"
  docker exec -i vidracaria-db pg_restore -f /dev/null < "$B" && echo "backup inteiro"
  docker compose --profile tools run --rm migrate npm run knex -- migrate:list
  docker compose --profile tools run --rm migrate
  bash scripts/db-criar-usuario-app.sh
  docker compose up -d backend frontend
  docker compose --profile tools run --rm migrate node dist/database/scripts/criarAdminDaPlataforma.js --email <seu e-mail> --nome "<seu nome>"
  # guarde a senha que aparece; ela não fica salva em lugar nenhum
  curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health
  curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/api/plataforma/saude
  docker compose logs --since 5m backend | grep -iE "erro|error" | tail -20
  ```
  Expected: 200 e depois 401.
  - Depois: entrar em `/plataforma/login` numa janela anônima e ver a lista.
  - Cadastrar uma vidraçaria de teste e entrar com o dono, para ver a troca de senha.
  - Bloquear a vidraçaria de teste e conferir o aviso.

  Caminho de volta:
  1. `migrate:down` das duas migrations, uma de cada vez, a mais nova primeiro: `20270101_usuarios_ultimo_acesso_e_troca_de_senha`, depois `20270101_admins_da_plataforma`.
  2. Voltar o código anterior e rodar `build` e `up -d`.
  3. As vidraçarias cadastradas pelo painel ficam no banco. Para tirar uma, é preciso apagar à mão (a etapa não tem exclusão).
