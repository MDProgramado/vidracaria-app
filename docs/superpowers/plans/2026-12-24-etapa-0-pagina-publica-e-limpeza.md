# Etapa 0 — Página pública sem a KM e limpeza dos testes — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tirar tudo o que é da KM Vidraçaria do site público e entregar um script que apaga os dados de teste de produção, mantendo preços, modelos e parâmetros.

**Architecture:** No frontend, a página pública vira uma página simples do sistema (nome provisório, uma frase, botão de entrar), e as páginas e componentes da KM saem. No backend, a limpeza é um arquivo SQL que apaga toda tabela fora de uma lista de tabelas mantidas, testado pelo Jest dentro de uma transação desfeita no fim. Um script bash roda esse SQL na VPS, com backup, contagens e confirmação.

**Tech Stack:** React + Vite + Vitest (frontend), Postgres 16 + Knex + Jest (backend), bash + docker (script da VPS).

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md` (seções 7.9 e 8, e a etapa 0 da seção 10).

## Global Constraints

- Branch `feat/saas-multiempresa`. Um PR só para a etapa 0. Nada direto na `main`. Quem junta o PR é o Maicon.
- Nome provisório do sistema: `Sistema para Vidraçarias`. Nenhum telefone, WhatsApp, e-mail ou Instagram na página pública até o Maicon mandar os dados.
- O endereço continua `xn--kmvidraaria-s9a.com.br` (não trocar URLs canônicas, sitemap, robots).
- Textos em português simples, frases curtas, sem marketing exagerado.
- Tabelas mantidas na limpeza: `glass_prices`, `accessories`, `labor_prices`, `product_templates`, `template_items`, `budget_examples`, `system_parameters`, `company_settings`, e as do Knex (`knex_migrations`, `knex_migrations_lock`).
- `company_settings` fica com uma linha só: `name = 'Minha Vidraçaria'`, `phone = '(00) 00000-0000'`, resto padrão (os mesmos valores da migration `003_add_config_tables.ts`).
- Sequências zeradas: `budget_number_seq`, `order_number_seq`, `client_code_seq`.
- `fiscal_config` é apagada inteira (tem CNPJ e certificado da KM). O sistema cria a linha de novo quando alguém salvar a configuração fiscal (`fiscal.service.ts` já trata a tabela vazia). Isso troca o "manter sem o certificado" do desenho por "apagar": mais simples e sem sobra da KM.
- Arquivos: o backend de produção não recebe variáveis `S3_*` no `docker-compose.yml`, então os arquivos ficam só em `/app/uploads` (volume `uploads`). A limpeza não mexe no MinIO.
- Admin depois da limpeza: o painel da plataforma só chega na etapa 5. Para o Maicon continuar entrando até lá, o script cria um usuário ADMIN com e-mail e senha digitados por ele. (Desvio do desenho, que dizia só "o admin de hoje é apagado".)
- O script nunca mostra senha na tela, nem em argumento de linha de comando.
- Os 627 testes do backend e o teste do frontend continuam passando. Nenhum teste apagado ou afrouxado.
- Arquivos com CRLF/BOM: preservar o fim de linha de cada arquivo ao editar. Scripts `.sh` e `.sql` novos com LF.

## Review Focus

1. **Tabela mantida com chave estrangeira para tabela apagada** (ex.: uma coluna `created_by` em `product_templates` apontando para `users`): a limpeza deve **falhar e não apagar nada**, nunca apagar a tabela mantida em cascata. Coberto pelo `TRUNCATE ... RESTRICT` dentro de uma transação única (Tarefa 2) e pelo teste "falha sem apagar nada quando uma tabela mantida aponta para uma apagada".
2. **Tabela nova que ninguém lembrou de listar:** deve ser apagada (a lista é das mantidas, não das apagadas). Teste "apaga tabela que não está em lista nenhuma" (Tarefa 2).
3. **Digitar outra coisa na confirmação, ou apertar Enter:** o script para sem apagar nada e diz isso. Verificação manual da Tarefa 3.
4. **Backup vazio ou corrompido** (disco cheio, `pg_dump` falhou): o script para antes de apagar. Verificação da Tarefa 3 (`pg_restore -l` no arquivo).
5. **Link antigo para `/servicos` ou `/contato`** (Google, WhatsApp de clientes): deve levar para a página inicial, não para uma página de erro. Teste de rotas da Tarefa 1.

---

### Task 1: Página pública sem a KM

**Files:**
- Modify: `frontend/src/config/site.ts`
- Modify: `frontend/src/pages/landing/LandingPage.tsx`
- Modify: `frontend/src/components/landing/HeroSection.tsx`, `LandingNavbar.tsx`, `LandingFooter.tsx`
- Delete: `frontend/src/components/landing/PortfolioSection.tsx`, `FeaturesGrid.tsx`, `ProcessSection.tsx`, `CredibilitySection.tsx`, `CtaSection.tsx`
- Delete: `frontend/src/pages/landing/ServicesPage.tsx`, `ContactPage.tsx`, `frontend/public/portfolio/` (fotos de obras da KM)
- Modify: `frontend/src/App.tsx` (rotas `/servicos` e `/contato` viram `<Navigate to="/" replace />`)
- Modify: `frontend/src/config/routeTitles.ts` (tirar `/servicos` e `/contato`; título padrão `SITE.name`)
- Modify: `frontend/src/pages/legal/PrivacyPage.tsx`, `TermsPage.tsx`
- Modify: `frontend/index.html`, `frontend/public/manifest.json`, `frontend/public/llms.txt`
- Test: `frontend/src/__tests__/semMarcaKm.test.ts`

**Interfaces:**
- Produces: `SITE` com só estes campos: `name`, `domain`, `url`, `title`, `description`, `keywords`, `ogImage`, `gaId`. Os campos `phone`, `phoneDisplay`, `whatsapp`, `email`, `city`, `state`, `instagram`, `instagramUrl` saem. Todo uso deles sai junto (o TypeScript aponta onde).

- [ ] **Step 1: Escrever o teste que falha**

`frontend/src/__tests__/semMarcaKm.test.ts` (Vitest, usa `node:fs` e `node:path`, sem render):

```ts
const PROIBIDOS = [/KM Vidra/i, /\bKM\b/, /98810-?7367/, /71988107367/, /km_vidracaria/i, /kmvidracaria/i, /Salvador/];
const ARQUIVOS = [
  'index.html', 'public/manifest.json', 'public/llms.txt',
  'src/config/site.ts', 'src/config/routeTitles.ts', 'src/App.tsx',
  // + todo arquivo em src/pages/landing, src/components/landing, src/pages/legal (listar com fs.readdirSync)
];
it.each(ARQUIVOS)('%s não tem marca, telefone nem cidade da KM', (arq) => {
  const texto = fs.readFileSync(path.resolve(__dirname, '../..', arq), 'utf8');
  for (const re of PROIBIDOS) expect(texto).not.toMatch(re);
});
it('a pasta public/portfolio não existe mais', () => {
  expect(fs.existsSync(path.resolve(__dirname, '../../public/portfolio'))).toBe(false);
});
it('SITE.name é o nome provisório', async () => {
  const { SITE } = await import('../config/site');
  expect(SITE.name).toBe('Sistema para Vidraçarias');
  expect(SITE).not.toHaveProperty('whatsapp');
  expect(SITE).not.toHaveProperty('phone');
});
it('rotas antigas /servicos e /contato redirecionam para /', () => {
  const app = fs.readFileSync(path.resolve(__dirname, '../App.tsx'), 'utf8');
  expect(app).toMatch(/path="\/servicos"\s+element={<Navigate to="\/" replace \/>}/);
  expect(app).toMatch(/path="\/contato"\s+element={<Navigate to="\/" replace \/>}/);
});
```

Observação: o domínio `xn--kmvidraaria-s9a` não casa com nenhum padrão acima (é de propósito: o endereço fica).

- [ ] **Step 2: Rodar e ver falhar**

Run: `cd frontend && npx vitest run src/__tests__/semMarcaKm.test.ts`
Expected: FAIL (várias ocorrências de "KM Vidraçaria", "Salvador", telefone; `portfolio` existe).

- [ ] **Step 3: Implementar**

- `site.ts`: `name: 'Sistema para Vidraçarias'`, `title: 'Sistema para Vidraçarias — orçamentos, produção e financeiro'`, `description: 'Sistema de gestão para vidraçarias: orçamentos, ordens de serviço, agenda, compras e financeiro num lugar só.'`, `keywords: 'sistema para vidraçaria, orçamento de vidraçaria, gestão de vidraçaria'`. Manter `domain`, `url`, `ogImage` (a imagem `og-image.png` atual já é neutra: "Vidraçaria OS"), `gaId`.
- `LandingPage.tsx`: `SeoHead`, `LandingNavbar`, `<main>` com `HeroSection`, `LandingFooter`, `CookieConsent`. Nada mais.
- `HeroSection.tsx`: título `SITE.name`, a frase de `SITE.description` e um botão "Entrar" (`<Link to="/login">`). Sem imagens de obra, sem WhatsApp.
- `LandingNavbar.tsx`: nome `SITE.name` no lugar do monograma "KM" e um botão "Entrar". Sem links de Serviços, Orçamento ou Contato.
- `LandingFooter.tsx`: `© <ano> SITE.name` e links para `/privacy` e `/terms`. Sem telefone, e-mail ou Instagram.
- `App.tsx`: remover os imports preguiçosos de `ServicesPage` e `ContactPage`; as duas rotas viram `<Navigate to="/" replace />` (importar `Navigate` de `react-router-dom`).
- `PrivacyPage.tsx` e `TermsPage.tsx`: trocar "KM Vidraçaria" por `SITE.name`; tirar a frase de serviços de vidraçaria em Salvador (Termos, seção de serviço) e trocar por "O sistema oferece ferramentas de gestão para vidraçarias: orçamentos, ordens de serviço, agenda, compras e financeiro."; trocar o foro de Salvador por "Estes Termos são regidos pelas leis brasileiras, em especial pela Lei nº 13.709/2018 (LGPD)."; tirar a linha `E-mail: ${SITE.email}` da Privacidade.
- `index.html`: `<title>`, `description`, `keywords`, `author`, `og:*` e `twitter:*` com os textos do `site.ts`; remover o bloco JSON-LD `LocalBusiness` inteiro (ele descreve a loja da KM). Manter `og:url` e `og:image` no domínio atual.
- `manifest.json`: `short_name: "Vidraçarias"`, `name: "Sistema para Vidraçarias"`, `description` igual à do `site.ts`.
- `llms.txt`: 3 linhas: `# Sistema para Vidraçarias`, a descrição, `Site: https://xn--kmvidraaria-s9a.com.br`.
- `routeTitles.ts`: tirar os padrões `/servicos` e `/contato`; fallback `SITE.name`.

- [ ] **Step 4: Rodar os testes, o build e o lint de tipos**

Run: `cd frontend && npx vitest run && npm run build`
Expected: todos os testes PASS (2 arquivos); o build (`tsc -b && vite build`) termina sem erros e gera `dist/index.html`.

- [ ] **Step 5: Conferir a página de verdade**

Run: `cd frontend && npx vite preview --port 4173` e abrir `http://localhost:4173/`, `/servicos`, `/privacy`.
Expected: página inicial com "Sistema para Vidraçarias" e botão "Entrar" que leva a `/login`; `/servicos` cai na inicial; nenhuma menção à KM. Parar o preview depois.

- [ ] **Step 6: Commit**

```bash
git add -A frontend
git commit -m "feat(site): página pública sem a marca da KM"
```

---

### Task 2: SQL de limpeza dos dados de teste

**Files:**
- Create: `scripts/sql/limpar-dados-teste.sql`
- Test: `backend/src/database/scripts/__tests__/limparDadosTeste.test.ts`

**Interfaces:**
- Produces: `scripts/sql/limpar-dados-teste.sql`, sem `BEGIN`/`COMMIT` (quem chama decide a transação: o bash usa `psql -1`, o teste usa uma transação do Knex desfeita no fim). Depois de rodar: toda tabela de `public` fora da lista mantida (Global Constraints) fica vazia; `company_settings` tem 1 linha padrão; as 3 sequências recomeçam em 1.

- [ ] **Step 1: Escrever o teste que falha**

Teste de integração (precisa do Postgres de teste, como os outros: `npm run test:setup` antes). Lê o SQL com `fs.readFileSync(path.resolve(__dirname, '../../../../../scripts/sql/limpar-dados-teste.sql'), 'utf8')`. Cada caso roda dentro de `db.transaction(async trx => { ...; await trx.rollback(); })` para não apagar os dados que os outros testes usam. `beforeAll` guarda `last_value`/`is_called` das 3 sequências; `afterAll` devolve com `setval` (mexer em sequência pode não ser desfeito pelo rollback).

Função de apoio no teste: `contagens(trx)` devolve `{ [tabela]: número }` para toda tabela base de `public`, numa consulta só:

```sql
select table_name,
  (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I', table_name), false, true, '')))[1]::text::int as total
from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'
```

Casos:
- `apaga os dados de teste e mantém preços, modelos e parâmetros`: antes de rodar, inserir 1 cliente (`clients`: `name`, `phone` '71999990000') e conferir que `users` > 0 e `glass_prices` > 0 (vêm do seed). Rodar o SQL. Esperado: toda tabela fora da lista mantida = 0; `glass_prices`, `accessories`, `labor_prices`, `product_templates`, `template_items`, `budget_examples`, `system_parameters` com a mesma contagem de antes; `company_settings` = 1 com `name = 'Minha Vidraçaria'` e `phone = '(00) 00000-0000'`.
- `zera as sequências`: depois do SQL, `select last_value, is_called from budget_number_seq` → `{ last_value: '1', is_called: false }` (bigint vem como string). Igual para `order_number_seq` e `client_code_seq`.
- `apaga tabela que não está em lista nenhuma`: `create table tabela_nova_teste (id int)` + `insert ... values (1)` na trx, rodar o SQL, esperar 0 linhas nela.
- `falha sem apagar nada quando uma tabela mantida aponta para uma apagada`: na trx, `alter table product_templates add column dono uuid references users(id)`; rodar o SQL deve rejeitar (`await expect(trx.raw(sql)).rejects.toThrow(/foreign key|referenced/i)`). Usar um `savepoint` (`trx.transaction`) para o erro não derrubar a trx externa, e conferir que `users` continua com a mesma contagem.

- [ ] **Step 2: Rodar e ver falhar**

Run (com os containers descartáveis `vid-ci-db`/`vid-ci-redis` e as variáveis de teste de sempre): `cd backend && npx jest src/database/scripts/__tests__/limparDadosTeste.test.ts --runInBand`
Expected: FAIL com `ENOENT` (o arquivo SQL não existe).

- [ ] **Step 3: Escrever `scripts/sql/limpar-dados-teste.sql`**

```sql
-- Apaga os dados de teste. Mantém preços, modelos e parâmetros.
-- Sem BEGIN/COMMIT: quem chama abre a transação (psql -1).
DO $$
DECLARE
  manter text[] := array['glass_prices','accessories','labor_prices','product_templates',
    'template_items','budget_examples','system_parameters','company_settings',
    'knex_migrations','knex_migrations_lock'];
  lista text;
BEGIN
  SELECT string_agg(format('%I', table_name), ', ' ORDER BY table_name) INTO lista
  FROM information_schema.tables
  WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    AND table_name <> ALL (manter);
  IF lista IS NOT NULL THEN
    EXECUTE 'TRUNCATE ' || lista || ' RESTART IDENTITY RESTRICT';
  END IF;
END $$;
```

Depois do bloco: `DELETE FROM company_settings;` e `INSERT INTO company_settings (name, phone) VALUES ('Minha Vidraçaria', '(00) 00000-0000');`, e `ALTER SEQUENCE IF EXISTS <seq> RESTART WITH 1;` para as 3 sequências. `RESTRICT` é o que garante o item 1 do Review Focus: se uma tabela mantida apontar para uma apagada, o `TRUNCATE` falha e nada é apagado. Nunca usar `CASCADE`.

- [ ] **Step 4: Rodar o teste e a suíte inteira**

Run: `cd backend && npx jest src/database/scripts/__tests__/limparDadosTeste.test.ts --runInBand` e depois `npx jest --runInBand`
Expected: 4 testes PASS no arquivo novo; suíte inteira 66 arquivos, 631 testes PASS (os 627 de antes + 4), nenhum outro quebrado (prova de que o rollback devolveu os dados).

- [ ] **Step 5: Commit**

```bash
git add scripts/sql/limpar-dados-teste.sql backend/src/database/scripts/__tests__/limparDadosTeste.test.ts
git commit -m "feat(db): SQL de limpeza dos dados de teste"
```

---

### Task 3: Script da VPS e README

**Files:**
- Create: `scripts/limpar-dados-teste.sh` (modo 100755, LF)
- Modify: `README.md` (seção de deploy: um parágrafo "Começar limpo")

**Interfaces:**
- Consumes: `scripts/sql/limpar-dados-teste.sql` (Tarefa 2).
- Produces: `bash scripts/limpar-dados-teste.sh`, rodado como root em `/root/vidracaria-app`. Variáveis opcionais: `DB_CONTAINER` (padrão `vidracaria-db`), `BACKEND_CONTAINER` (padrão `vidracaria-backend`), `REDIS_CONTAINER` (padrão `vidracaria-redis`), `BACKUP_DIR` (padrão `backups-manuais`).

- [ ] **Step 1: Escrever o script**

Mesmo estilo de `scripts/db-criar-usuario-app.sh` (`set -euo pipefail`, `cd "$(dirname "$0")/.."`, mensagens em português). Ordem, cada passo parando o script se falhar:

1. Conferir que os 3 containers estão rodando (`docker inspect -f '{{.State.Running}}'`).
2. Pedir o e-mail do novo admin (`read -r`) e a senha duas vezes (`read -rs`), mínimo 8 caracteres, iguais. Gerar o hash dentro do container do backend, passando a senha pela entrada padrão, nunca por argumento: `printf '%s' "$SENHA" | docker exec -i "$BACKEND_CONTAINER" node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>require('bcrypt').hash(s,12).then(h=>process.stdout.write(h)))"`. Conferir que o hash começa com `$2`. Apagar `SENHA` da memória do shell (`unset`).
3. Mostrar as contagens de todas as tabelas (a mesma consulta do teste da Tarefa 2), via `docker exec -i "$DB_CONTAINER" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -At -F " | "'`.
4. Dizer o que vai ser apagado e o que fica, e pedir: `Digite APAGAR para continuar:`. Qualquer outra resposta: `Nada foi apagado.` e sair com código 1.
5. Backup: `mkdir -p "$BACKUP_DIR"`, `pg_dump -Fc` do container para `$BACKUP_DIR/antes-limpeza-<AAAAmmdd_HHMMSS>.dump`; conferir que o arquivo tem mais de 0 bytes e que `docker exec -i "$DB_CONTAINER" pg_restore -l < arquivo > /dev/null` passa. Se não, parar com `Backup falhou. Nada foi apagado.` Mostrar o caminho do backup.
6. Rodar o SQL: `docker exec -i "$DB_CONTAINER" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -1 -q' < scripts/sql/limpar-dados-teste.sql`.
7. Criar o admin: `INSERT INTO users (name, email, password_hash, role) VALUES ('Administrador', :'email', :'hash', 'ADMIN')`, passando e-mail e hash com `psql -v email=... -v hash=...` e o SQL pela entrada padrão (o `:'var'` do psql cuida das aspas).
8. Apagar os arquivos de teste: `docker exec "$BACKEND_CONTAINER" sh -c 'find /app/uploads -mindepth 1 -delete'`.
9. Limpar o cache e as filas: `docker exec "$REDIS_CONTAINER" redis-cli FLUSHALL`.
10. Mostrar as contagens de novo e: `Pronto. Entre com <email>. Backup em <caminho>.`

- [ ] **Step 2: Testar o script num ambiente descartável**

Num Postgres descartável com o mesmo nome de usuário de produção (`docker run -d --name vid-limpa-db -e POSTGRES_USER=vidracaria_user -e POSTGRES_PASSWORD=x -e POSTGRES_DB=vidracaria postgres:16-alpine`), mais `vid-limpa-redis` (`redis:7-alpine`) e `vid-limpa-node` (`node:20`, com `npm i bcrypt` e uma pasta `/app/uploads` com um arquivo qualquer). Rodar migrations e seeds contra ele, inserir 1 cliente. Rodar:

`DB_CONTAINER=vid-limpa-db BACKEND_CONTAINER=vid-limpa-node REDIS_CONTAINER=vid-limpa-redis BACKUP_DIR=<scratchpad>/bk bash scripts/limpar-dados-teste.sh`

Conferir, uma rodada para cada:
- Responder `nao` na confirmação → sai com "Nada foi apagado.", contagens iguais, nenhum backup criado.
- Responder `APAGAR` → backup criado e listável; `clients` e `users` antigos = 0; `glass_prices` igual; `users` = 1 (o admin novo, papel ADMIN); `/app/uploads` vazio; `redis-cli dbsize` = 0.
- Login: o hash gravado confere com a senha digitada (`node -e "require('bcrypt').compare(...)"` no `vid-limpa-node`, senha pela entrada padrão).
- A senha não aparece em nenhuma saída nem em `ps`.

Nunca usar os nomes de container `vidracaria-*` aqui (são os do Maicon). Apagar os 3 containers descartáveis no fim.

- [ ] **Step 3: README**

Na seção de deploy, depois da "Primeira vez", um parágrafo curto "Começar limpo": o que o script apaga, o que mantém, que ele faz backup antes e pede para digitar APAGAR, e o comando `bash scripts/limpar-dados-teste.sh`, seguido de `docker compose restart backend`.

- [ ] **Step 4: Commit, push e PR**

```bash
git add scripts/limpar-dados-teste.sh README.md
git update-index --chmod=+x scripts/limpar-dados-teste.sh
git commit -m "feat(scripts): limpeza dos dados de teste na VPS"
git push -u origin feat/saas-multiempresa
```

Abrir o PR com o desenho e este plano incluídos, os números de testes que rodaram de verdade, e os passos da VPS. Esperar a CI passar. Não juntar o PR.

---

## Depois do merge (na VPS, quem roda é o Maicon)

```bash
cd /root/vidracaria-app
git pull
docker compose build frontend && docker compose up -d frontend
bash scripts/limpar-dados-teste.sh
docker compose restart backend
```
