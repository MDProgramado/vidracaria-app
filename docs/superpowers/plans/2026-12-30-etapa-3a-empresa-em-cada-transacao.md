# Etapa 3a — a empresa em cada transação do banco: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Toda consulta feita dentro de uma requisição ou de um job chega ao banco com `app.company_id` da empresa. O login, a renovação do token e a checagem de e-mail usam funções do banco que não dependem da empresa. A trava (RLS) ainda não é ligada; isso é a 3b.

**Architecture:**
- O `db` exportado por `backend/src/config/database.ts` ganha dois ganchos, instalados por `instalarEmpresaNoBanco(knex)`:
  1. **Consulta solta** (fora de transação), com empresa no contexto: vira uma transação curta. Numa conexão só, roda `BEGIN; SELECT set_config('app.company_id', '<uuid>', true)`, depois a consulta, depois `COMMIT`, ou `ROLLBACK` se a consulta der erro.
  2. **Transação aberta pelo código** (`db.transaction`): logo depois do `BEGIN`, roda o mesmo `set_config(..., true)`.
- Sem empresa no contexto, a consulta segue como hoje.
- O `set_config` com `true` vale só até o fim da transação. Por isso nada passa para a próxima requisição que pegar a mesma conexão do pool.
- A conexão só fica presa durante o trabalho no banco: entre duas consultas da mesma requisição (por exemplo, esperando a IA), ela volta para o pool.

**Tech Stack:** Knex 3.2.10 (pg), Postgres 16, Jest com banco real.

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md`, seção 7.5 ("Como o `app.company_id` chega ao banco" e "Consultas antes de existir empresa") e seção 11 (riscos). A divisão da etapa 3 em 3a (mecanismo) e 3b (políticas RLS e testes de trava e de vazamento) foi combinada com o Maicon.

**Branch:** `feat/etapa-3a-empresa-em-cada-transacao`, a partir da `main`.

## Global Constraints

Regras do mecanismo, da seção 7.5:
- "Nenhum `SET` fora de transação."
- "Uma requisição nunca enxerga o `app.company_id` de outra."
- "Nenhuma conexão fica presa enquanto se espera a IA, um serviço externo ou a montagem de um arquivo. A transação com `app.company_id` envolve só o trabalho no banco."
- "Transação sempre fechada, inclusive em erro."
- "O `companyId` vem do `asyncContext`. Os 370 pontos não devem precisar mudar de assinatura (proposta: o `db` exportado por `backend/src/config/database.ts` cuida disso a partir do contexto)."

Sobre as funções `SECURITY DEFINER` (seção 11):
- "Funções `SECURITY DEFINER` passam por cima da trava. Cada uma precisa fazer uma coisa só, com `search_path` fixo, e ter teste próprio."
- "O usuário do app só recebe permissão de executá-las. A tabela `users` continua com a trava" (7.5).

Gerais:
- A suíte de hoje continua passando: backend 95 suítes / 776 testes, frontend 5 arquivos / 41 testes. Não se apaga teste nem se afrouxa regra.
- Português simples em mensagens, comentários e PR.

## O que já existe

- Na VPS, o backend conecta como `vidracaria_app`, que não é superusuário e não tem `BYPASSRLS` (conferido pelo Maicon em 30/12/2026). O usuário vem de `scripts/db-criar-usuario-app.sh`.
- Os testes e a CI conectam como `test`, que é superusuário. Os testes de mecanismo desta etapa criam no banco de teste um usuário igual ao do app, para chamar as funções como ele.
- A tabela `companies` não tem `company_id` e não terá trava (7.2). A checagem "esta empresa está bloqueada?" (`companyIsActive`) continua uma consulta comum, sem função nova.

## Fora desta parte (vai para a 3b)

- As políticas RLS, o teste da trava, o teste de vazamento e o teste de chamadas lentas.
- O que roda sem empresa no contexto e, com a trava ligada, passaria a ver 0 linhas:
  - a varredura `recoverStaleGenerating`;
  - o alerta de vencimento (`dueDateAlert`);
  - a checagem de senha fraca do admin na subida (`index.ts`);
  - o backup das 02:00, que roda `pg_dump` com o usuário do app.
  A 3b decide cada um. Nesta parte, eles ficam como estão.

## Review Focus

1. **Conexão devolvida ao pool com transação aberta.** Se a consulta ou o `COMMIT` falhar, a conexão não pode voltar ao pool no meio de uma transação. Se voltar, a próxima requisição herda o `app.company_id` e um "current transaction is aborted". Teste na Task 1.
2. **Vazamento pelo pool.** Com uma só conexão no pool, uma consulta da empresa A seguida de uma consulta sem contexto mostra `app.company_id` vazio. Duas empresas consultando ao mesmo tempo, cada uma vê a sua. Teste na Task 1.
3. **Conexão presa enquanto se espera.** Entre duas consultas da mesma requisição, `pool.numUsed()` é 0. Teste na Task 1.
4. **Empresa que não é UUID.** O id vai para o SQL dentro do texto do `BEGIN`. Um id fora do formato UUID lança erro antes de chegar ao banco. Teste na Task 1.
5. **Função `SECURITY DEFINER` que faz mais que uma coisa.** Cada função devolve só o necessário: o login devolve o hash da senha, porque o app compara com bcrypt; a renovação não devolve o hash. As funções têm `search_path` fixo e nenhum `EXECUTE` para `PUBLIC`. Teste na Task 2.

---

### Task 1: O db define a empresa em cada transação

**Files:**
- Create: `backend/src/shared/empresaNoBanco.ts`
- Modify: `backend/src/config/database.ts` (chama `instalarEmpresaNoBanco(db)`)
- Test: `backend/src/shared/__tests__/empresaNoBanco.test.ts`

**Interfaces:**
- Consumes: `currentCompanyId` não serve aqui, porque lança erro sem contexto. Use a leitura que não lança: o `asyncContext.getStore()?.companyId` de `backend/src/shared/companyContext.ts`. Se não houver função exportada para isso, exporte `companyIdDoContexto(): string | undefined`.
- Produces:
  - `export function instalarEmpresaNoBanco(knex: Knex): Knex`, que instala os dois ganchos e devolve o mesmo objeto;
  - `export function sqlDaEmpresa(companyId: string): string`, que devolve `"BEGIN; SELECT set_config('app.company_id', '<uuid>', true)"` e lança `Error('Empresa inválida para o banco')` se o id não for UUID.

Onde ficam os ganchos (Knex 3.2.10):
- consulta solta: `Runner.prototype.ensureConnection` (`knex/lib/execution/runner.js`), no caminho em que o builder não traz `_connection`;
- transação: o `begin(conn)` da transação do Postgres (`knex/lib/dialects/postgres/execution/pg-transaction.js`), depois do `BEGIN` original.

Instale pela instância (`knex.client.runner` e `knex.client.transaction`), sem mexer no protótipo global, para não afetar a instância do Knex da linha de comando (migrations).

- [ ] **Step 1: Escrever os testes** (banco real)

Cada teste cria a própria instância com `knex({ ...config.test, pool: { min: 1, max: 1 } })` e `instalarEmpresaNoBanco`. Com uma conexão só, as consultas usam sempre a mesma. `afterAll` chama `destroy()` em cada instância.

`ler(conn)` faz `SELECT current_setting('app.company_id', true) AS c` e devolve `c`, tratando `null` e `''` como vazio.

- `'consulta solta leva a empresa do contexto'`: `runAsCompany(A, () => ler(k))` dá `A`.
- `'sem contexto, nada é definido'`: `ler(k)` fora de contexto dá vazio.
- `'a empresa não passa para a próxima consulta da mesma conexão'`: `runAsCompany(A, () => ler(k))` e depois, fora de contexto, `ler(k)` dá vazio.
- `'transação do código leva a empresa'`, dentro de `runAsCompany(A, ...)`:
  - `k.transaction(async (trx) => ler(trx))` dá `A`;
  - `const trx = await k.transaction(); ler(trx); await trx.commit()` dá `A`;
  - um savepoint (`trx.transaction(...)`) também dá `A`.
- `'erro na consulta fecha a transação'`:
  - `runAsCompany(A, () => k.raw('SELECT 1/0'))` rejeita;
  - depois, fora de contexto, `ler(k)` dá vazio, sem "current transaction is aborted";
  - `k.raw('SELECT 1')` funciona.
- `'a conexão volta ao pool entre duas consultas'`: dentro de `runAsCompany(A, ...)`, faça `ler(k)`, depois `expect(k.client.pool.numUsed()).toBe(0)`, depois `ler(k)` dá `A`.
- `'duas empresas ao mesmo tempo, cada uma vê a sua'`: com `pool: { min: 2, max: 2 }`, 20 promessas alternando A e B, cada uma com `runAsCompany(x, () => ler(k))`. Cada uma dá o seu `x`.
- `'empresa que não é UUID não chega ao banco'`: `sqlDaEmpresa("x'; DROP TABLE users; --")` lança `'Empresa inválida para o banco'`.
- `'o db do app já vem com o gancho'`: `runAsCompany(A, () => ler(db))` dá `A`, com o `db` de `config/database`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/shared/__tests__/empresaNoBanco.test.ts`
Expected: FAIL, porque `empresaNoBanco` não existe.

- [ ] **Step 3: Implementar**

`backend/src/shared/empresaNoBanco.ts`:
- consulta solta com empresa: pegar a conexão do pool; rodar `sqlDaEmpresa(id)` direto no cliente `pg` (`conn.query`); rodar a consulta com a mesma conexão; `COMMIT`. Em erro, `ROLLBACK` e relança. No `finally`, devolve a conexão.
- Se o próprio `ROLLBACK` falhar, a conexão não volta ao pool: ela é destruída (`knex.client.pool.destroy(conn)`, ou o que o pool do Knex 3 oferecer). Comentário explica o porquê.
- transação: depois do `BEGIN`, `conn.query("SELECT set_config('app.company_id', $1, true)", [id])`. Aqui vai como parâmetro, porque o comando é um só.
- O comentário no topo do arquivo resume as regras da seção 7.5 que o mecanismo cumpre.

- [ ] **Step 4: Rodar e ver passar; suíte do backend**

Run:
- `npx jest --runInBand src/shared/__tests__/empresaNoBanco.test.ts`;
- a suíte inteira em segundo plano, com o log na pasta do plano.

Expected: tudo passando. A suíte inteira roda com o gancho ligado, porque todo teste usa o `db` do app. Ela é a prova de que nada quebra.

- [ ] **Step 5: Commit**

```bash
git add backend/src/shared/empresaNoBanco.ts backend/src/shared/companyContext.ts backend/src/config/database.ts backend/src/shared/__tests__/empresaNoBanco.test.ts
git commit -m "feat(banco): app.company_id em cada transação, a partir do contexto"
```

---

### Task 2: Funções do banco para o que roda antes de existir empresa; suíte, README e PR

**Files:**
- Create: `backend/src/database/migrations/20261230_funcoes_sem_empresa.ts`
- Modify: `backend/src/modules/auth/auth.service.ts` (login e renovação)
- Modify: `backend/src/modules/users/users.service.ts` (e-mail único no sistema todo, em `create` e `update`)
- Modify: `backend/src/modules/auth/__tests__/auth.service.test.ts`, só no banco simulado (o `db.raw` passa a ser chamado)
- Modify: `scripts/db-criar-usuario-app.sh` (`GRANT EXECUTE` nas três funções)
- Create: `backend/src/__tests__/helpers/usuarioDoApp.ts`
- Test: `backend/src/database/__tests__/funcoesSemEmpresa.test.ts`
- Modify: `README.md` (números dos testes)

**Interfaces:**
- Produces, as funções SQL, cada uma `SECURITY DEFINER`, `STABLE`, `SET search_path = public, pg_temp`, `REVOKE ALL ... FROM PUBLIC`:
  - `app_usuario_para_login(p_email text)`: devolve `(id, name, email, role, team_member_id, company_id, password_hash)` de `users`, com `email = p_email` e `deleted_at IS NULL`. Zero ou uma linha.
  - `app_usuario_por_id(p_id uuid)`: devolve `(id, name, email, role, team_member_id, company_id)`, sem `password_hash`. Zero ou uma linha.
  - `app_email_em_uso(p_email text, p_exceto uuid)`: devolve `boolean`. É verdade se existe usuário com esse e-mail, `deleted_at IS NULL` e `id` diferente de `p_exceto` (que pode vir nulo).
- A migration dá `GRANT EXECUTE` ao usuário do app: `vidracaria_app` se existir, conferido em `pg_roles` dentro de um `DO`. O script `db-criar-usuario-app.sh` passa a fazer o mesmo grant, para a reinstalação funcionar.
- `usuarioDoApp.ts` exporta `async function conexaoComoUsuarioDoApp(): Promise<Knex>`. Ela cria no banco de teste o usuário `vidracaria_app`, se não existir, com `LOGIN PASSWORD 'teste-local'`, `NOSUPERUSER NOBYPASSRLS` e os mesmos grants do script, e devolve uma instância do Knex conectada como ele. A senha é só do banco de teste local e da CI.

Hoje `login` busca o usuário sem `deleted_at IS NULL`. A função passa a filtrar isso. Um usuário apagado deixa de entrar, que é o que `users.service` já supõe ao conferir e-mail.

- [ ] **Step 1: Escrever os testes** (`funcoesSemEmpresa.test.ts`, banco real)

Use `criarEmpresaDeTeste` para ter um usuário da empresa A, e a conexão como usuário do app para chamar as funções.
- `'login acha o usuário pelo e-mail, sem empresa no contexto'`: `app_usuario_para_login(email)` devolve uma linha com o `company_id` de A e um `password_hash` não vazio.
- `'renovação acha o usuário pelo id e não devolve a senha'`: `app_usuario_por_id(id)` devolve a linha, e a linha não tem a chave `password_hash`.
- `'usuário apagado não entra'`: marque `deleted_at` e confira que `app_usuario_para_login` devolve 0 linhas.
- `'e-mail em uso vale no sistema todo'`:
  - `app_email_em_uso(emailDeA, null)` dá `true`;
  - com `p_exceto` = id do próprio usuário, dá `false`;
  - com um e-mail novo, dá `false`.
- `'as funções são seguras'`, para cada uma das três:
  - `pg_proc.prosecdef` é `true`;
  - `proconfig` contém `search_path=public, pg_temp`;
  - `has_function_privilege('public', '<assinatura>', 'EXECUTE')` é `false`;
  - `has_function_privilege('vidracaria_app', '<assinatura>', 'EXECUTE')` é `true`.
- `'a migration volta e vai de novo'`, no padrão da 2d1: depois do `down`, as três funções não existem em `pg_proc`; depois do `up`, existem.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/database/__tests__/funcoesSemEmpresa.test.ts`
Expected: FAIL, porque a migration não existe.

- [ ] **Step 3: Implementar**

- A migration cria as funções. O `down` as apaga com `DROP FUNCTION IF EXISTS`, com a assinatura.
- `auth.service.ts`:
  - `login` usa `db.raw('SELECT * FROM app_usuario_para_login(?)', [email])`;
  - `refreshToken` usa `app_usuario_por_id`;
  - `getMe` continua com `db('users')`, porque roda dentro da requisição, com empresa.
- `users.service.ts`: as duas conferências de e-mail usam `app_email_em_uso`. As mensagens e o 409 continuam iguais.
- Aplique no banco de teste: `npx knex --knexfile src/knexfile.ts migrate:latest --env test`.

- [ ] **Step 4: Rodar e ver passar; suíte inteira**

Run, nesta ordem:
- `npx jest --runInBand src/database src/modules/auth src/modules/users src/__tests__/integration/loginEmpresa.test.ts src/__tests__/integration/controllers/authControllers.test.ts`;
- a suíte inteira em segundo plano;
- `npx tsc --noEmit -p tsconfig.json`;
- `npx eslint .`;
- no frontend, `npm test` e `npm run build`.

Expected:
- tudo passando;
- `tsc` sem erro;
- `eslint` sem erro e com no máximo 58 avisos.

O `landing.test.tsx` passou do tempo limite nesta máquina na 2d1 e na 2d3, e passou sozinho e na CI. Se acontecer de novo, rode o arquivo sozinho e anote no ledger e no PR. Não aumente o tempo limite.

- [ ] **Step 5: Commit, README, push e PR**

No README, atualize o número de testes do backend com o da última execução.

```bash
git add backend/src scripts/db-criar-usuario-app.sh README.md
git commit -m "feat(banco): funções do banco para login, renovação e e-mail sem empresa"
```

O PR leva:
- os números de testes que rodaram de verdade;
- o aviso de que a trava ainda não está ligada;
- a lista do que a 3b precisa decidir (ver "Fora desta parte");
- os passos da VPS, com backup antes, pois esta parte tem migração;
- depois da migração, uma conferência: `vidracaria_app` tem `EXECUTE` nas três funções.

```bash
cd /root/vidracaria-app
git pull
docker compose build backend frontend
B=/root/backups-manuais/antes-etapa3a-$(date +%Y%m%d_%H%M%S).dump
docker exec vidracaria-db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$B" && chmod 600 "$B"
docker exec -i vidracaria-db pg_restore -f /dev/null < "$B" && echo "backup inteiro"
docker compose --profile tools run --rm migrate
docker exec vidracaria-db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -c "select p.proname, has_function_privilege('\''vidracaria_app'\'', p.oid, '\''EXECUTE'\'') from pg_proc p where p.proname like '\''app\\_%'\''"'
docker compose up -d backend frontend
docker compose ps
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health
```

Push e PR vão direto, sem pedir. Espere a CI. Não junte o PR.
