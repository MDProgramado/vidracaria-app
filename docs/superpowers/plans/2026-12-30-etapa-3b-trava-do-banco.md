# Etapa 3b — a trava do banco (RLS): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ligar a trava do banco (RLS) nas 36 tabelas com `company_id`. Antes, ajustar o que hoje roda sem empresa e passaria a ver 0 linhas. Por fim, provar com testes que o app, conectado como `vidracaria_app`, funciona e não vaza dados entre empresas.

**Architecture:**
- Uma migration liga a RLS e cria a política `isolamento_empresa` em cada tabela com `company_id`. A política é a da seção 7.5. Ela vale para o `vidracaria_app`, que não é dono das tabelas. O superusuário passa por cima (migrations, seeds, `db-backup`).
- O que roda fora de requisição passa a rodar **empresa por empresa**, com `runAsCompany`. A tabela `companies` não tem trava, então o app pode listar as empresas. Isso vale para:
  - a varredura de imagens presas;
  - o alerta de vencimento;
  - o aviso de senha fraca do admin.
- O pedido público de exclusão (LGPD) descobre a empresa do cliente por uma função `SECURITY DEFINER` pequena.
- O agendamento noturno de backup do app sai, como a seção 7.5 decide.
- Os testes que provam a trava carregam o app numa cópia isolada dos módulos (`jest.isolateModules`), conectada como `vidracaria_app`. Com o superusuário, a RLS não vale, e a suíte de hoje não prova nada sobre ela.

**Tech Stack:** Postgres 16 (RLS), Knex 3.2.10, Jest com banco real, supertest.

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md`:
- seção 7.5: trava, consultas antes de existir empresa, jobs, backup;
- seção 8: migração, passo 3;
- seção 9: teste da trava e de vazamento;
- seção 11: chamadas lentas, `SECURITY DEFINER`, erro na política.

**Base:** a 3a está na `main`:
- `backend/src/shared/empresaNoBanco.ts`;
- as funções `app_*` da migration `20261230_funcoes_sem_empresa.ts`;
- `backend/src/__tests__/helpers/usuarioDoApp.ts`.

**Branch:** `feat/etapa-3b-trava-do-banco`, a partir da `main`.

## Global Constraints

A política, verbatim da seção 7.5:

```sql
ALTER TABLE <t> ENABLE ROW LEVEL SECURITY;
CREATE POLICY isolamento_empresa ON <t>
  USING (company_id = nullif(current_setting('app.company_id', true), '')::uuid)
  WITH CHECK (company_id = nullif(current_setting('app.company_id', true), '')::uuid);
```

- "Sem `app.company_id` definido, a política não devolve nenhuma linha e recusa gravações. Na dúvida, o banco fecha."
- "Não é aceitável dar `BYPASSRLS` ao usuário do app." (7.6)
- "Funções `SECURITY DEFINER` passam por cima da trava. Cada uma precisa fazer uma coisa só, com `search_path` fixo, e ter teste próprio." (11)
- "Erro na política RLS pode deixar tudo vazio. Por isso a etapa 3 vem depois da 2 e é testada numa cópia do banco de produção antes." (11)
- "Job sem `companyId` falha e é registrado no log." (7.5)
- "Cada migration precisa de um `down` que funcione." (8)
- A suíte de hoje continua passando: backend 97 suítes / 794 testes, frontend 5 arquivos / 41 testes. Não se apaga teste nem se afrouxa regra.
- Português simples em mensagens, comentários e PR.

## Fora desta parte

- **Backup manual** (`POST /api/maintenance/backup`) e as rotas `/health/detailed` e `/health/metrics`. Vão para a plataforma na etapa 4.
  - Com a trava ligada, o backup manual roda com o usuário do app. O `pg_dump` falha e a tela mostra o erro.
  - Até a etapa 4, o backup do banco é o serviço `db-backup` do compose, que usa o superusuário.
  - O PR avisa isso.
- **Link público de LGPD por empresa** (etapa 4). Aqui só se mantém o pedido de hoje funcionando com a trava.
- **Ações da plataforma** em `audit_logs` com `company_id` nulo (etapa 5). A política não deixa o app gravar nem ler essas linhas.
- **Script de preços** `npm run precos:atualizar`. Ele passa a precisar do superusuário e deve rodar pelo container `migrate`. Sem empresa no contexto, como o usuário do app, a gravação é recusada e nada muda (a transação volta). Fica escrito no comentário do script.

## Review Focus

1. **Rota que consulta o banco fora do contexto.** Com a trava, ela devolve vazio ou dá 500. Exemplos: uma promessa solta depois da resposta, um evento ou um timer. Toda rota GET sem parâmetro deve responder sem 500, como usuário do app. Teste na Task 3.
2. **Vazamento pelo pool com a trava ligada.** Requisições simultâneas de A e B, no mesmo pool, nunca veem os dados uma da outra. Teste na Task 3.
3. **Pool esgotado por chamada lenta.** Com 12 chamadas à IA esperando, mais que o pool de 10, uma lista de outra empresa responde em menos de 1 s. Teste na Task 3.
4. **Tabela nova com `company_id` sem política.** Toda tabela com a coluna tem a RLS ligada e a política. O teste lê `information_schema` e não uma lista fixa. Teste na Task 1.
5. **Tarefa global que para na primeira empresa com erro.** Se uma empresa falha, as outras rodam e o erro vai para o log. Teste na Task 2.

---

### Task 1: A trava nas tabelas e o teste da trava

**Files:**
- Create: `backend/src/database/migrations/20261230_trava_por_empresa.ts`
- Create: `backend/src/__tests__/helpers/appComoUsuarioDoApp.ts`
- Test: `backend/src/database/__tests__/travaPorEmpresa.test.ts`

**Interfaces:**
- Consumes: `conexaoComoUsuarioDoApp(): Promise<Knex>` (3a), `criarEmpresaDeTeste`/`apagarEmpresaDeTeste`, `TEMPLATE_COMPANY_ID`.
- Produces:
  - `export const TABELAS_COM_TRAVA: readonly string[]` na migration, com as 36 tabelas de hoje:
    - accessories, ai_learning_logs, attachments, audit_logs, budget_examples, budget_items, budgets;
    - client_worksites, clients, company_counters, company_settings, consents, contacts;
    - fiscal_config, fiscal_invoices, gdpr_requests, glass_prices, install_photos, install_signatures;
    - labor_prices, measurement_photos, measurements, notifications, order_events, payments;
    - product_templates, purchase_items, purchase_lists, push_subscriptions, reference_photos;
    - schedule_events, system_parameters, team_members, template_items, users, work_orders.
  - `up` liga a RLS e cria a política `isolamento_empresa` em cada uma, com o texto exato das Global Constraints. Não usa `FORCE ROW LEVEL SECURITY`: o dono e o superusuário continuam passando.
  - `down` faz `DROP POLICY IF EXISTS isolamento_empresa ON <t>` e `ALTER TABLE <t> DISABLE ROW LEVEL SECURITY`.
  - `export async function carregarComoUsuarioDoApp<T>(carregar: () => T, antes?: () => void): Promise<{ modulo: T; fechar: () => Promise<void> }>` em `appComoUsuarioDoApp.ts`. Ela faz, nesta ordem:
    1. chama `conexaoComoUsuarioDoApp()`, para garantir o usuário e as permissões, e destrói a conexão devolvida;
    2. troca `process.env.TEST_DATABASE_URL` pela URL do `vidracaria_app`;
    3. dentro de `jest.isolateModules`, roda `antes?.()` (para `jest.doMock`) e `carregar()`;
    4. devolve o env como estava.
  - `fechar()` destrói o `db` da cópia isolada e fecha, na cópia, o que o `src/__tests__/setup.ts` fecha: os clientes Redis do cache e a `pdfQueue`.
  - A URL do usuário do app sai de `usuarioDoApp.ts`. Exporte de lá `urlDoUsuarioDoApp(): string`, em vez de montar a URL duas vezes.

- [ ] **Step 1: Escrever os testes** (`travaPorEmpresa.test.ts`, banco real)

`beforeAll` cria as empresas A e B com `criarEmpresaDeTeste`, um cliente em cada uma (com o `db` do superusuário) e `app = await conexaoComoUsuarioDoApp()`. `afterAll` fica dentro do `describe`.
- `'toda tabela com company_id tem a trava'`: para cada tabela de `information_schema.columns` com `column_name = 'company_id'`:
  - `pg_class.relrowsecurity` é `true`;
  - existe em `pg_policies` uma política `isolamento_empresa` cujo `qual` e `with_check` contêm `current_setting('app.company_id'`;
  - o conjunto de tabelas é igual a `TABELAS_COM_TRAVA`.
- `'sem empresa, o usuário do app não vê nada'`: para cada tabela da trava, `count(*)` como `app`, sem `set_config`, dá 0. Como superusuário, `clients` tem pelo menos 2 linhas; isso garante que o 0 vem da trava.
- `'sem empresa, gravar é recusado'`: para cada tabela da trava, como `app` e cada uma num savepoint (`trx.transaction`), `INSERT INTO <t> (company_id) VALUES ('<A>')` falha com código `42501`.
  - Se o gatilho `BEFORE INSERT` de alguma tabela der outro erro antes, registre um Ruling com o nome da tabela e o código que apareceu. Não tire a tabela do teste.
- `'com a empresa A, vê só A e não grava em B'`, numa transação do `app` com `set_config('app.company_id', A, true)`:
  - `select company_id from clients` devolve só A;
  - `update clients set name = name where company_id = B` muda 0 linhas;
  - `insert into clients (company_id, name, phone) values (B, ...)` falha com `42501`.
- `'a migration volta e vai de novo'`: numa transação desfeita, no padrão da 2d3:
  - depois do `down`, nenhuma tabela da lista tem `relrowsecurity`;
  - depois do `up`, todas têm.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/database/__tests__/travaPorEmpresa.test.ts`
Expected: FAIL, porque a migration não existe.

- [ ] **Step 3: Implementar** a migration e o helper, e aplicar no banco de teste (`npx knex --knexfile src/knexfile.ts migrate:latest --env test`).

- [ ] **Step 4: Rodar e ver passar; suíte inteira**

Run:
- o arquivo de teste;
- a suíte inteira em segundo plano, com log.

Expected: tudo passando. A suíte conecta como superusuário, então ela não muda com a trava. Se mudar, é um achado: investigue antes de seguir.

- [ ] **Step 5: Commit**

```bash
git add backend/src/database/migrations/20261230_trava_por_empresa.ts backend/src/__tests__/helpers backend/src/database/__tests__/travaPorEmpresa.test.ts
git commit -m "feat(banco): trava por empresa (RLS) nas tabelas com company_id"
```

---

### Task 2: O que roda sem empresa

**Files:**
- Modify: `backend/src/shared/jobsDaEmpresa.ts` (`paraCadaEmpresa`)
- Modify: `backend/src/modules/budgetImages/itemImage.service.ts` (`recoverStaleGenerating`)
- Modify: `backend/src/modules/finance/dueDateAlert.service.ts` (`runDueDateAlerts`)
- Create: `backend/src/shared/senhaFracaDoAdmin.ts`
- Modify: `backend/src/index.ts`:
  - chama `avisarSenhaFracaDoAdmin()`;
  - tira o `cron.schedule('0 2 * * *', ...)` do backup e o import do `BackupService`.
- Create: `backend/src/database/migrations/20261230_funcao_empresa_do_cliente.ts`
- Modify: `backend/src/modules/gdpr/gdpr.service.ts` (`requestDeletion`)
- Modify: `backend/src/__tests__/helpers/usuarioDoApp.ts` e `scripts/db-criar-usuario-app.sh`: `EXECUTE` também na função nova
- Modify: `backend/src/database/scripts/atualizarPrecos.ts`: só o comentário do topo, sobre rodar com o superusuário
- Test: `backend/src/shared/__tests__/semEmpresaComTrava.test.ts`

**Interfaces:**
- Consumes: `carregarComoUsuarioDoApp` (Task 1), `runAsCompany`, `scoped`, `withCompany`.
- Produces:
  - `export async function paraCadaEmpresa(nomeDaTarefa: string, fn: (companyId: string) => Promise<void>): Promise<void>`.
    - Lê os ids de `companies` com `db`, sem contexto.
    - Roda `fn` em cada empresa, uma de cada vez, dentro de `runAsCompany`.
    - O erro de uma empresa vai para `logger.error`, com o nome da tarefa e o id da empresa, e as outras seguem.
  - `recoverStaleGenerating(timeoutMinutes = 10): Promise<number>` continua com a mesma assinatura. Roda por empresa com `scoped('budget_items')` e devolve a soma.
  - `runDueDateAlerts(): Promise<void>` continua com a mesma assinatura. Roda por empresa, e as consultas passam a ser `scoped`.
  - `export async function avisarSenhaFracaDoAdmin(): Promise<number>`.
    - Para cada empresa, confere os usuários `ADMIN` com `deleted_at` nulo contra `'admin123'`.
    - Registra `logger.warn` com o id da empresa, sem o e-mail.
    - Devolve quantas empresas têm admin com essa senha.
    - O texto do aviso continua o de hoje.
  - Função `app_empresa_do_cliente(p_client_id uuid) RETURNS uuid`:
    - `SECURITY DEFINER`, `STABLE`, `SET search_path = public, pg_temp`, `REVOKE ALL ... FROM PUBLIC`;
    - `GRANT EXECUTE` ao `vidracaria_app` se ele existir, como na 3a;
    - devolve `company_id` de `clients` com `id = p_client_id` e `deleted_at IS NULL`, ou nulo;
    - exporte `FUNCAO_EMPRESA_DO_CLIENTE = 'app_empresa_do_cliente(uuid)'`.
  - `requestDeletion(clientId)`:
    - acha a empresa pela função; sem empresa, lança `'Cliente não encontrado'`, como hoje;
    - grava o pedido dentro de `runAsCompany(empresa, ...)` com `withCompany`.

- [ ] **Step 1: Escrever os testes** (`semEmpresaComTrava.test.ts`)

Cada teste carrega os módulos com `carregarComoUsuarioDoApp`, então eles rodam como `vidracaria_app`, com a trava. Os dados de A e B são criados com o `db` do superusuário.
- `'a varredura de imagens presas roda em todas as empresas'`:
  - um `budget_items` em `gerando`, com `image_gen_started_at` de 1 hora atrás, em A e outro em B;
  - `recoverStaleGenerating()` devolve pelo menos 2;
  - os dois itens ficam `erro_geracao`.
- `'o alerta de vencimento avisa cada empresa'`:
  - uma OS vencida, com saldo, em A e outra em B;
  - depois de `runDueDateAlerts()`, há uma notificação "OS Atrasada" com `company_id` de A e outra com o de B.
- `'o aviso de senha fraca enxerga o admin de cada empresa'`:
  - o admin de A com `password_hash = bcrypt.hash('admin123', 4)`;
  - `avisarSenhaFracaDoAdmin()` devolve pelo menos 1.
- `'uma empresa com erro não impede as outras'`:
  - `paraCadaEmpresa('teste', fn)`, em que `fn` lança erro para A;
  - `fn` é chamada para B;
  - a promessa resolve.
- `'o pedido público de exclusão acha a empresa do cliente'`: `requestDeletion(idDoClienteDeB)` cria o pedido com `company_id` de B.
  - Com um UUID que não existe, lança `'Cliente não encontrado'`.
- `'a função da empresa do cliente é segura'`:
  - `prosecdef` é `true`;
  - `proconfig` é `['search_path=public, pg_temp']`;
  - não há `EXECUTE` para `public`;
  - há `EXECUTE` para `vidracaria_app`;
  - o down e o up da migration apagam e recriam a função.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/shared/__tests__/semEmpresaComTrava.test.ts`
Expected:
- FAIL: com a trava, a varredura, o alerta e o aviso veem 0 linhas;
- o pedido de exclusão dá 'Cliente não encontrado';
- `paraCadaEmpresa` e a função não existem.

- [ ] **Step 3: Implementar**, e aplicar a migration no banco de teste.

- [ ] **Step 4: Rodar e ver passar; suíte inteira**

Run:
- o arquivo de teste;
- os testes que já existem desses módulos (`src/modules/finance`, `src/modules/budgetImages`, `src/modules/gdpr`, `src/jobs`);
- a suíte inteira em segundo plano.

Expected: tudo passando.

- [ ] **Step 5: Commit**

```bash
git add backend/src scripts/db-criar-usuario-app.sh
git commit -m "feat(banco): tarefas globais por empresa e pedido de LGPD com a trava ligada"
```

---

### Task 3: O app como usuário do app: rotas, vazamento e chamadas lentas

**Files:**
- Test: `backend/src/__tests__/integration/appComTrava.test.ts`
- Modify: o que o teste mostrar quebrado. Cada correção leva um Ruling no ledger, com a rota e a causa.

**Interfaces:**
- Consumes: `carregarComoUsuarioDoApp(() => require('../../app').default, antes?)` (Task 1), `criarEmpresaDeTeste`.
- Produces: nenhuma interface nova.

- [ ] **Step 1: Escrever os testes** (supertest contra o app carregado como `vidracaria_app`)

`beforeAll` cria A e B (com tokens), um cliente com nome próprio em cada uma ("Cliente só de A" e "Cliente só de B") e um orçamento em cada uma.
- `'toda rota GET sem parâmetro responde sem erro com a trava'`:
  - a lista sai de todos os `*.routes.ts` montados em `app.ts`: rotas `GET` sem `:param`, com o prefixo da montagem;
  - para cada uma, com o token de A, o status é menor que 500;
  - o teste junta as falhas e mostra todas de uma vez: `expect(falhas).toEqual([])`, com `{ rota, status, corpo }`.
- `'A e B ao mesmo tempo nunca veem os dados uma da outra'`:
  - 20 requisições simultâneas a `GET /api/clients`, alternando os tokens de A e B;
  - cada resposta de A contém "Cliente só de A" e não contém "Cliente só de B";
  - o mesmo para B.
- `'chamada lenta à IA não prende conexão'`:
  - em `antes`, `jest.doMock` do `parseBudgetText` (`src/modules/budgets/parser`) com uma resposta válida, depois de esperar 1500 ms;
  - dispare 12 `POST /api/budgets/parse` de A sem esperar;
  - depois de 200 ms, `GET /api/clients` com o token de B responde 200 em menos de 1000 ms;
  - depois, as 12 chamadas terminam sem 500.
  - O pool de teste tem `max: 10`. Se a conexão ficasse presa durante a IA, a lista de B esperaria a IA.
  - Se o `parseRateLimiter` barrar, use o bypass de teste que já existe em `withTestBypass`. Não aumente limite.
- `'gravar pelo app grava na empresa certa'`: com o token de B, `POST /api/clients` cria o cliente. Como superusuário, a linha tem `company_id` de B.

- [ ] **Step 2: Rodar**

Run: `npx jest --runInBand src/__tests__/integration/appComTrava.test.ts`
Expected:
- os testes de vazamento e de gravação passam, porque as Tasks 1 e 2 já valem;
- a varredura das rotas pode mostrar rotas que dão 500 com a trava. Cada uma é um achado do Review Focus 1;
- se nada falhar, registre no ledger que a varredura passou de primeira e quantas rotas ela visitou.

- [ ] **Step 3: Corrigir cada rota que falhou** com superpowers:systematic-debugging. A causa costuma ser uma consulta fora do contexto. Corrija na origem. Não tire a rota da lista.

- [ ] **Step 4: Rodar e ver passar; suíte inteira** em segundo plano.

Expected: tudo passando.

- [ ] **Step 5: Commit**

```bash
git add backend/src
git commit -m "test(banco): app com a trava ligada, sem vazamento e sem conexão presa"
```

---

### Task 4: Conferência numa cópia do banco de produção; README e PR

**Files:**
- Create: `scripts/sql/conferir-trava.sql`
- Create: `scripts/db-testar-trava-na-copia.sh`
- Test: `backend/src/database/__tests__/conferirTrava.test.ts`
- Modify: `README.md` (números dos testes; uma linha sobre a trava e sobre o `db-backup` ser o backup do banco)

**Interfaces:**
- `conferir-trava.sql` roda como superusuário, numa transação que termina em `ROLLBACK`. Ele devolve uma linha por tabela da trava: `tabela | total_da_modelo | app_com_empresa | app_sem_empresa | ok`.
  - `total_da_modelo`: linhas com `company_id` da empresa modelo, contadas pelo superusuário.
  - `app_com_empresa`: as mesmas linhas, com `SET LOCAL ROLE vidracaria_app` e `set_config` na empresa modelo.
  - `app_sem_empresa`: com o `set_config` vazio.
  - `ok`: `total_da_modelo = app_com_empresa AND app_sem_empresa = 0`.
  - Use `query_to_xml` com `format('%I')` para contar cada tabela sem plpgsql. Use uma tabela temporária com `GRANT` ao `vidracaria_app` para guardar os totais entre as trocas de papel.
  - Fica sem comandos do `psql` (`\set`), para o teste rodar o mesmo arquivo pelo Knex.
- `db-testar-trava-na-copia.sh <arquivo.dump>`, na VPS:
  1. cria o banco `vidracaria_copia_trava` (para, se já existir);
  2. restaura o dump nele com `pg_restore` como superusuário;
  3. roda as migrations nele com `docker compose --profile tools run --rm migrate sh -c 'DATABASE_URL="${DATABASE_URL%/*}/vidracaria_copia_trava" npm run migrate'`;
  4. roda `conferir-trava.sql` nele e mostra o resultado;
  5. sai com erro se alguma linha tiver `ok = f`;
  6. apaga o banco de cópia sempre (`trap`).
  - Não mostra senha nem lê o `.env`.

- [ ] **Step 1: Escrever o teste** (`conferirTrava.test.ts`)
  - `'a conferência da trava passa no banco de teste'`:
    - garanta o usuário do app (`conexaoComoUsuarioDoApp`) e destrua a conexão;
    - rode o arquivo com `db.raw(fs.readFileSync(...))`;
    - pegue o resultado do `SELECT` final;
    - toda linha tem `ok = true`, e o número de linhas é `TABELAS_COM_TRAVA.length`.
  - `'a conferência termina sem deixar nada'`: depois, como superusuário, a sessão não está em transação (`SELECT 1` funciona) e a tabela temporária não existe.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/database/__tests__/conferirTrava.test.ts`
Expected: FAIL, porque o arquivo não existe.

- [ ] **Step 3: Implementar** o SQL e o script.

Expected: `bash -n scripts/db-testar-trava-na-copia.sh` passa. O script não roda aqui, porque precisa do container `vidracaria-db`; o PR diz isso.

- [ ] **Step 4: Rodar tudo**

Run:
- o teste;
- a suíte inteira em segundo plano;
- `npx tsc --noEmit -p tsconfig.json`;
- `npx eslint .`;
- no frontend, `npm test` e `npm run build`.

Expected:
- tudo passando;
- `eslint` com no máximo 58 avisos.

O `landing.test.tsx` já passou do tempo limite nesta máquina e passou sozinho e na CI. Se acontecer de novo, rode o arquivo sozinho e anote no ledger e no PR. Não aumente o tempo limite.

- [ ] **Step 5: README, commit, push e PR**

No README, atualize o número de testes do backend com o da última execução.

```bash
git add scripts/sql/conferir-trava.sql scripts/db-testar-trava-na-copia.sh backend/src/database/__tests__/conferirTrava.test.ts README.md
git commit -m "feat(banco): conferência da trava numa cópia do banco de produção"
```

O PR leva:
- os números de testes que rodaram de verdade;
- o que fica para a etapa 4 (o backup manual falha com a trava e a tela mostra o erro; saúde detalhada; link público de LGPD);
- os passos da VPS abaixo, com o teste na cópia **antes** da migração de verdade;
- a volta, se algo der errado: `docker compose --profile tools run --rm migrate npm run migrate:rollback`, que desfaz o último lote (as duas migrations desta parte), e depois `docker compose up -d backend`.

```bash
cd /root/vidracaria-app
git pull
docker compose build backend frontend
B=/root/backups-manuais/antes-etapa3b-$(date +%Y%m%d_%H%M%S).dump
docker exec vidracaria-db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$B" && chmod 600 "$B"
docker exec -i vidracaria-db pg_restore -f /dev/null < "$B" && echo "backup inteiro"
bash scripts/db-testar-trava-na-copia.sh "$B"
# só siga se a última linha for "trava conferida na cópia"
docker compose --profile tools run --rm migrate
docker compose up -d backend frontend
docker compose ps
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health
docker compose logs --since 5m backend | grep -iE "erro|error|sem empresa" | tail -20
crontab -l
```

Depois, entre no sistema e abra a lista de orçamentos e a de clientes.

O `crontab -l` é para saber se o `db-backup` já roda sozinho. O agendamento noturno do app sai nesta parte. Se não houver linha do `db-backup`, o PR propõe esta, e o Maicon decide se instala:

```
0 2 * * * cd /root/vidracaria-app && docker compose --profile backup run --rm db-backup >> /root/backups-manuais/db-backup.log 2>&1
```

Push e PR vão direto, sem pedir. Espere a CI. Não junte o PR.
