# Etapa 4 — arquivos por empresa e o resto da área pública: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fechar o isolamento antes do painel da plataforma. Cada arquivo passa a ser de uma empresa e só abre com login dessa empresa. O backup e a saúde detalhada saem da área das empresas. O pedido público de exclusão (LGPD) passa a ser por empresa, com um formulário que o cliente final consegue usar.

**Architecture:**
- **Arquivos.** Todo arquivo novo vai para `companies/<companyId>/<pasta>/<uuid><ext>`, no disco (`/app/uploads`) ou no S3. O banco guarda `/api/arquivos/<chave>`.
  - A rota `GET /api/arquivos/*` pede login e só entrega chaves que começam com `companies/<companyId de quem pede>/`. Qualquer outra resposta é 404.
  - O `express.static('/uploads')` sai.
  - O servidor também só lê arquivos da empresa do contexto (`storage.getFile`). Assim, um `logo_url` com a chave de outra empresa não entra no PDF.
  - O frontend busca imagens e anexos pela API, com o token, e mostra como `blob:`.
  - O certificado fiscal vai para `/app/privado/companies/<id>/certificados/`, fora de qualquer rota.
  - Um script move os arquivos de hoje (`/uploads/...`) para a pasta da empresa de cada linha e troca a URL no banco.
- **Backup e saúde.** As rotas `/api/maintenance/*`, `/health/detailed` e `/health/metrics` passam a exigir um token da plataforma (`scope: 'platform'`). Esse token só nasce na etapa 5. Até lá, essas rotas respondem 404 para qualquer usuário de empresa. As telas de backup e de saúde saem do menu e das rotas do frontend; os arquivos das telas ficam para a etapa 5.
  - O `db-backup` passa a apagar os dumps com mais de 14 dias.
- **LGPD.** Uma página pública `/privacidade/<id da empresa>` mostra o nome da vidraçaria e um formulário (nome, telefone, e-mail, mensagem). O pedido entra só naquela empresa, sem cliente ligado. Na tela LGPD, o ADMIN liga o pedido a um cliente e depois processa como hoje.
  - A rota antiga `POST /api/gdpr/request-deletion` e a função `app_empresa_do_cliente` saem. O sistema não procura cliente em várias empresas.
- **Push.** Uma função `SECURITY DEFINER` pequena libera o `endpoint` de um navegador que estava em outra empresa. Assim a inscrição de push funciona quando a pessoa troca de vidraçaria no mesmo navegador.

**Tech Stack:** Express 4, Knex 3.2.10, Postgres 16 com RLS, Jest com banco real e supertest, React + Vitest.

**Spec:** `docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md`:
- seção 7.5: Arquivos; Backup e saúde do sistema; Pedido público de exclusão de dados (LGPD);
- seção 9: testes de Arquivos e de Backup e saúde;
- seção 10, etapa 4;
- seção 11: "Esquecer um ponto" e funções `SECURITY DEFINER`.

**Base:** a etapa 3b está na `main` (RLS nas 36 tabelas, `paraCadaEmpresa`, `carregarComoUsuarioDoApp`, `db-backup` agendado na VPS às 02:00).

**Branch:** `feat/etapa-4-arquivos-e-area-publica`, a partir da `main`.

**Decisão do Maicon (2026-12-30):** o pedido de LGPD vira um formulário público por empresa; o pedido chega sem cliente ligado e o ADMIN liga ao cliente.

## Global Constraints

Verbatim da seção 7.5:
- "Arquivos novos vão para `companies/<companyId>/...` no MinIO e na pasta `uploads`."
- "Todos os arquivos passam a ser servidos só por uma rota com login que confere se o arquivo é da empresa de quem pede. O `express.static` de `/uploads` sai."
- "Nenhum arquivo precisa abrir para o cliente final sem login."
- "O certificado fiscal não pode ficar dentro de `uploads`. [...] Ele vai para uma pasta privada por empresa, fora de qualquer rota pública."
- "o backup do banco inteiro e as rotas `/health/detailed` e `/health/metrics` (tela `HealthPage`) saem da área das empresas e vão para o painel da plataforma."
- "O backup automático passa a ser só o serviço `db-backup` do compose."
- "o link público passa a incluir a empresa (ex.: `/privacidade/<id da empresa>`), e o pedido vai para ela. O sistema não procura o cliente em todas as empresas, porque isso revelaria em quais vidraçarias a pessoa é cliente."

Verbatim da seção 9:
- "`/uploads/<nome>` sem login não abre nada. Usuário de B não abre arquivo de A, nem sabendo o nome."
- "ADMIN de empresa não consegue disparar backup nem ver `/health/detailed` e `/health/metrics`."

E também:
- "Funções `SECURITY DEFINER` [...] Cada uma precisa fazer uma coisa só, com `search_path` fixo, e ter teste próprio." (11)
- "Não é aceitável dar `BYPASSRLS` ao usuário do app." (7.6)
- Cada migration tem um `down` que funciona.
- Nome de arquivo salvo é sempre um UUID novo, nunca o nome que veio do usuário.
- A suíte de hoje continua passando: backend 101 suítes / 812 testes, frontend 5 arquivos / 41 testes. Teste só muda quando a regra que ele prova sai ou fica mais rígida, e o PR diz qual.
- `eslint` do backend com no máximo 58 avisos.
- Português simples em mensagens, comentários e PR.

## Review Focus

1. **Caminho torto na rota de arquivos.** Com `..`, `%2e%2e`, `%2f`, barra invertida, chave vazia ou chave de outra empresa, a resposta é 404 e nada é lido fora de `companies/<empresa de quem pede>/`. Teste na Task 1.
2. **URL de outra empresa num campo de texto livre.** Se o `logo_url` (texto livre na tela da empresa) apontar para um arquivo de B, o PDF de A não carrega esse arquivo. Teste na Task 1.
3. **Imagem que troca ou some.** O componente que busca a imagem com login libera o `blob:` antigo quando o `src` muda e quando sai da tela. Se a busca falhar, mostra o texto alternativo, sem quebrar a página. Teste na Task 2.
4. **Script de mover rodado duas vezes, ou com arquivo faltando.** A segunda vez não move nada. Um arquivo faltando é contado e a URL fica como está. Nada é apagado sem cópia feita antes. Teste na Task 3.
5. **Pedido público com empresa errada.** Com id malformado ou empresa inexistente, a resposta é 404 com a mesma mensagem. A resposta de sucesso não traz nenhum id, nem da empresa nem do pedido. Teste na Task 5.

## Fora desta parte

- **Painel da plataforma** (etapa 5): o login da plataforma, o token `scope: 'platform'` e as telas de backup e de saúde dentro do painel. Com esse token, o backup do app ainda roda com o usuário do app e não leva o banco inteiro; isso também fica para a etapa 5.
- **S3/MinIO:** a produção não passa `S3_*` para o backend, então usa o disco. O código do S3 recebe o mesmo prefixo de empresa, mas a CI não tem MinIO e esse caminho não é testado. O PR diz isso.
- **Exportar os dados de uma empresa:** fora deste projeto (seção 7.5).
- **Avisos adiados da 3b** que não são de isolamento: o aviso de senha fraca antes do `listen` e o `dedup` do aviso de vencimento.

---

### Task 1: Arquivos por empresa no backend

**Files:**
- Modify: `backend/src/shared/storage.ts`
- Modify: `backend/src/shared/imageProcessor.ts`
- Create: `backend/src/modules/arquivos/arquivos.routes.ts`
- Modify: `backend/src/app.ts` (monta `/api/arquivos`; tira o `express.static`)
- Modify (quem salva arquivo, com a pasta de cada um):
  - `modules/clients/clients.service.ts:220` → `'anexos'`
  - `modules/budgetImages/budgetImages.controller.ts:92` → `'imagens'`
  - `jobs/imageGenerationJob.ts:76` → `'imagens'`
  - `modules/budgets/budgets.controller.ts:203` → `'pdfs'`
  - `jobs/generatePdfJob.ts` (chave do S3) → `companies/<id>/pdfs/...`
  - `modules/fiscal/fiscal.service.ts:182` → `salvarCertificado`
- Modify: `docker-compose.yml` (volume `privado:/app/privado` no backend) e `backend/Dockerfile` (cria `/app/privado` do `appuser`)
- Modify: `frontend/src/pages/config/CompanyPage.tsx:824` (o exemplo `/uploads/certs/...` sai)
- Test: `backend/src/modules/arquivos/__tests__/arquivos.test.ts`

**Interfaces:**
- Produces:
  - `PASTA_DOS_ARQUIVOS: string` (`<cwd>/uploads`) e `PASTA_PRIVADA: string` (`<cwd>/privado`), em `shared/storage.ts`. O `imageProcessor` passa a usar `PASTA_DOS_ARQUIVOS`.
  - `type PastaDeArquivo = 'anexos' | 'imagens' | 'pdfs' | 'fotos/raw' | 'fotos/optimized' | 'fotos/thumbs'`.
  - `storage.saveFile(file, pasta: PastaDeArquivo): Promise<string>`: devolve `/api/arquivos/companies/<currentCompanyId()>/<pasta>/<uuid><ext>`. Sem empresa no contexto, lança (é o `currentCompanyId()`).
  - `storage.getFile(url): Promise<{ buffer; contentType } | null>` e `storage.deleteFile(url)`: só agem em `/api/arquivos/companies/<empresa do contexto>/...`; qualquer outra URL dá `null` / não faz nada.
  - `chaveDaUrl(url: string): string | null` e `chaveEhDaEmpresa(chave: string, companyId: string): boolean` (sem `..`, `.`, vazio, `\` nem `%`; só `[A-Za-z0-9_./-]`; começa com `companies/<companyId>/`).
  - `storage.salvarCertificado(buffer: Buffer, ext: '.pfx' | '.p12'): Promise<string>`: grava em `PASTA_PRIVADA/companies/<id>/certificados/certificado_<uuid><ext>` e devolve `privado:companies/<id>/certificados/<nome>`.
  - `GET /api/arquivos/*`: `authenticate`. Chave fora da empresa de `req.user.companyId`, ou que não existe → `404 { error: 'Arquivo não encontrado' }`. Sucesso: o conteúdo, `Content-Type` pela extensão (`.png .jpg .jpeg .webp .gif .pdf`; o resto `application/octet-stream` com `Content-Disposition: attachment`), `Cache-Control: private, max-age=300` e `X-Content-Type-Options: nosniff`.

- [ ] **Step 1: Escrever os testes** (`arquivos.test.ts`, com `criarEmpresaDeTeste` para A e B)
  - `'arquivo salvo por A fica na pasta de A e abre para A'`: dentro de `runAsCompany(A)`, `saveFile({ buffer, originalname: 'foto.png', mimetype }, 'imagens')`. A URL casa `^/api/arquivos/companies/<A>/imagens/[0-9a-f-]{36}\.png$`. O arquivo existe em `PASTA_DOS_ARQUIVOS/companies/<A>/imagens/`. `GET` com o token de A → 200, mesmo conteúdo, `content-type` `image/png`, `cache-control` com `private`.
  - `'B não abre arquivo de A, nem sabendo o nome'`: mesmo `GET` com o token de B → 404.
  - `'sem login não abre'`: sem token → 401. `GET /uploads/<nome do arquivo>` → 404.
  - `'caminho torto dá 404'`: com o token de A, cada um destes → 404:
    - `companies/<A>/../<B>/imagens/x.png`
    - `companies/<A>/%2e%2e/<B>/imagens/x.png`
    - `companies%2f<A>%2fimagens%2fx.png`
    - `companies/<A>/imagens/..%5c..%5cx.png`
    - `companies/<A>/`
    - `../package.json`
  - `'o servidor não lê arquivo de outra empresa'`: dentro de `runAsCompany(A)`, `storage.getFile(<url do arquivo de B>)` → `null`. `storage.getFile('/uploads/qualquer.png')` → `null`. `deleteFile(<url de B>)` não apaga o arquivo de B.
  - `'certificado vai para a pasta privada'`: `salvarCertificado(buffer, '.pfx')` dentro de A. O arquivo fica em `PASTA_PRIVADA/companies/<A>/certificados/`, e nada novo aparece em `PASTA_DOS_ARQUIVOS`. `GET /api/arquivos/<o que veio depois de 'privado:'>` com o token de A → 404.
  - `'fotos de visita e instalação vão para a pasta da empresa'`: `processUpload(buffer png, 'x.png')` dentro de A devolve as três URLs em `/api/arquivos/companies/<A>/fotos/{raw,optimized,thumbs}/`, e as três abrem para A.
  - No `afterAll` (dentro do `describe`), apague `companies/<A>` e `companies/<B>` das duas pastas.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/modules/arquivos/__tests__/arquivos.test.ts`
Expected: FAIL. A rota não existe, `saveFile` não aceita pasta, e o `/uploads` ainda abre.

- [ ] **Step 3: Implementar** as interfaces acima e trocar cada chamada da lista de arquivos.
  - Na rota, a chave é `req.params[0]` (o Express já decodifica). Confira `chaveEhDaEmpresa` e, no disco, que `path.resolve(PASTA_DOS_ARQUIVOS, chave)` começa com `PASTA_DOS_ARQUIVOS + path.sep`.
  - Os testes de unidade que hoje esperam `/uploads/...` passam a esperar `/api/arquivos/companies/...`. Isso é a regra nova, não afrouxamento.
  - Para o `generatePdfJob`, a URL local continua `/api/budgets/<id>/pdf/download`. Só a chave do S3 muda.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx jest --runInBand src/modules/arquivos src/modules/clients src/modules/budgetImages src/modules/budgets src/modules/fiscal src/modules/installs src/modules/visits src/jobs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(arquivos): arquivos por empresa, só com login; certificado em pasta privada"
```

### Task 2: O frontend mostra arquivos com login

**Files:**
- Create: `frontend/src/components/arquivos/ImagemComLogin.tsx`
- Create: `frontend/src/services/arquivoService.ts`
- Modify:
  - `components/budgets/BudgetImageApprovalModal.tsx:57`
  - `components/clients/ClientAttachmentsList.tsx:185`, o link do anexo vira um botão
  - `pages/config/ReferencePhotosPage.tsx:247`
  - todo `<img src={...url}>` ou `href={...url}` com URL de arquivo do backend que o `grep` abaixo achar
- Test: `frontend/src/components/arquivos/__tests__/ImagemComLogin.test.tsx`

**Interfaces:**
- Consumes: as URLs `/api/arquivos/...` da Task 1. A base do axios é `/api`, então a busca usa `api.get(url.replace(/^\/api/, ''), { responseType: 'blob' })`.
- Produces:
  - `<ImagemComLogin src={string | null | undefined} alt={string} className?: string />`.
    - Uma URL que começa com `/api/arquivos/` é buscada com login e mostrada como `URL.createObjectURL(blob)`.
    - Outra URL (`blob:`, `data:`, `http`) passa direto.
    - Na troca de `src` e ao sair da tela, chama `URL.revokeObjectURL` do `blob:` que criou.
    - Se a busca falhar, mostra o `alt` num quadro cinza.
  - `abrirArquivo(url: string, nome?: string): Promise<void>`: busca com login e abre numa aba nova (`window.open`). Se o navegador bloquear, baixa como `nome`.

- [ ] **Step 1: Escrever os testes** (com `vi.mock('../../services/api')`)
  - `'busca o arquivo com login e mostra como blob'`: com `src='/api/arquivos/companies/x/imagens/a.png'`, o `api.get` é chamado com `'/arquivos/companies/x/imagens/a.png'` e `{ responseType: 'blob' }`, e a `<img>` recebe o `blob:` de `createObjectURL`.
  - `'URL de fora passa direto'`: com `src='blob:abc'`, o `api.get` não é chamado e a `<img>` tem `src='blob:abc'`.
  - `'libera o blob ao trocar e ao sair'`: troque o `src` e desmonte. O `revokeObjectURL` é chamado com o primeiro e com o segundo `blob:`.
  - `'busca que falha mostra o texto'`: o `api.get` rejeita, e aparece o texto do `alt`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx vitest run src/components/arquivos`
Expected: FAIL, componente não existe.

- [ ] **Step 3: Implementar** o componente e o serviço, e trocar os usos.

Para achar os usos: `grep -rnE "src=\{[^}]*(url|Url)|href=\{[^}]*(url|Url)" frontend/src --include=*.tsx`. Deixe de fora os que mostram `URL.createObjectURL` de um arquivo ainda não enviado.

- [ ] **Step 4: Rodar e ver passar**

Run: `npx vitest run` e `npm run build` (no frontend)
Expected: PASS, build ok.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(arquivos): o frontend busca imagens e anexos com login"
```

### Task 3: Mover os arquivos de hoje para a pasta da empresa

**Files:**
- Create: `backend/src/database/scripts/moverArquivosParaEmpresa.ts`
- Test: `backend/src/database/__tests__/moverArquivosParaEmpresa.test.ts`

**Interfaces:**
- Consumes: `paraCadaEmpresa` (3b), `scoped`, `PASTA_DOS_ARQUIVOS` e `PASTA_PRIVADA` (Task 1).
- Produces:
  - `COLUNAS_DE_ARQUIVO: ReadonlyArray<[tabela: string, coluna: string]>`:
    - `attachments.file_url`, `measurement_photos.photo_url`, `install_photos.photo_url`, `install_signatures.signature_image`, `payments.receipt_url`;
    - `reference_photos.photo_url`, `budget_items.base_photo_url`, `budget_items.generated_image_url`;
    - `company_settings.logo_url`, `budgets.pdf_url`, `fiscal_invoices.xml_url`, `fiscal_invoices.danfe_url`;
    - `fiscal_config.certificado_digital_path`.
  - `moverArquivos(opcoes: { aplicar: boolean }): Promise<Relatorio>`, com `type Relatorio = Record<'tabela.coluna', { movidos: number; semArquivo: number; foraDoDisco: number }>`.
    - Para cada empresa e cada coluna, pega as linhas cujo valor começa com `/uploads/`. O arquivo de origem é `PASTA_DOS_ARQUIVOS/<resto>`, e o destino é `companies/<id>/legado/<uuid><ext>`. O certificado vai para `PASTA_PRIVADA/companies/<id>/certificados/`, com o valor `privado:...`.
    - Com `aplicar`, copia, atualiza a linha (`scoped(tabela)`) e só então apaga a origem.
    - Sem `aplicar`, só conta.
    - Origem que não existe conta em `semArquivo`, e a linha fica como está. Valor `http...` conta em `foraDoDisco`.
  - O script roda pela linha de comando: `node dist/database/scripts/moverArquivosParaEmpresa.js [--aplicar]`. Ele imprime o relatório em tabela e termina com `"nada mudou (rode com --aplicar)"` ou `"arquivos movidos"`.

- [ ] **Step 1: Escrever os testes** (empresa A; grave arquivos de verdade em `PASTA_DOS_ARQUIVOS`)
  - `'sem --aplicar só conta'`: um anexo de A com `file_url = '/uploads/<nome>'` e o arquivo no disco. `moverArquivos({ aplicar: false })` conta `movidos: 1` em `attachments.file_url`. O banco e o disco continuam iguais.
  - `'com --aplicar move e troca a URL'`: depois do `aplicar: true`, a URL casa `^/api/arquivos/companies/<A>/legado/`. O arquivo novo existe com o mesmo conteúdo, a origem sumiu, e `GET` na URL nova com o token de A dá 200.
  - `'rodar de novo não move nada'`: a segunda chamada conta 0 em tudo.
  - `'arquivo faltando é contado e a URL fica'`: uma foto com `/uploads/nao-existe.png` conta `semArquivo: 1`, e o valor continua igual.
  - `'certificado vai para a pasta privada'`: `fiscal_config.certificado_digital_path = '/uploads/cert.pfx'` vira `privado:companies/<A>/certificados/...`, e o arquivo sai de `uploads`.
  - `'a lista cobre toda coluna de arquivo'`: as colunas de `information_schema.columns` com nome `%url`, `%_path`, `photo_url` ou `signature_image`, menos as que não guardam arquivo (anote cada uma no teste, com o motivo), são iguais a `COLUNAS_DE_ARQUIVO`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/database/__tests__/moverArquivosParaEmpresa.test.ts`
Expected: FAIL, módulo não existe.

- [ ] **Step 3: Implementar.** A parte da linha de comando fica atrás de `if (require.main === module)`, para o teste importar só a função.

- [ ] **Step 4: Rodar e ver passar.** Confira também que `npm run build` gera `dist/database/scripts/moverArquivosParaEmpresa.js`.

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(arquivos): script que move os arquivos de hoje para a pasta da empresa"
```

### Task 4: Backup e saúde fora da área das empresas

**Files:**
- Create: `backend/src/middleware/somentePlataforma.ts`
- Modify: `backend/src/middleware/auth.ts` (`scope?: 'platform'` opcional no `user` e no payload, sem outra mudança)
- Modify: `backend/src/modules/maintenance/backup.routes.ts`, `backend/src/modules/health/health.routes.ts`
- Modify: `frontend/src/App.tsx` (saem as rotas `config/backup` e `config/health`), `frontend/src/components/layout/AppShell.tsx:87` (sai o item "Configurações & Backup")
- Modify: `docker-compose.yml`
  - o `db-backup` apaga dumps com mais de 14 dias depois de criar o novo: `find /backups -name 'vidracaria_*.dump' -mtime +14 -delete`;
  - o comentário do volume `app_backups` deixa de falar em "Backups automáticos (02:00)".
- Modify: `README.md` (backup e saúde)
- Test: `backend/src/modules/maintenance/__tests__/somenteDaPlataforma.test.ts`

**Interfaces:**
- Produces: `somentePlataforma(req, res, next)`. Se `req.user?.scope !== 'platform'`, responde `404 { error: 'Não encontrado' }`. Vai depois do `authenticate`, de modo que sem token a resposta continua 401.

- [ ] **Step 1: Escrever os testes** (ADMIN da empresa modelo)
  - `'ADMIN de empresa não dispara backup'`: `POST /api/maintenance/backup` → 404, e o `BackupService.runBackup` não é chamado (`jest.spyOn`).
  - `'ADMIN de empresa não vê o status do backup'`: `GET /api/maintenance/backup/status` → 404.
  - `'ADMIN de empresa não vê a saúde detalhada'`: `GET /health/detailed` e `GET /health/metrics` → 404.
  - `'a saúde simples continua aberta'`: `GET /health` → 200.
  - `'sem login continua 401'`: `POST /api/maintenance/backup` sem token → 401.
  - `'o db-backup apaga dumps antigos'`: o `docker-compose.yml` lido como texto tem, no serviço `db-backup`, `-mtime +14 -delete`, depois do `pg_dump`.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/modules/maintenance src/modules/health`
Expected: FAIL nos testes novos. Os testes de rota que hoje esperam 200 para o ADMIN também falham depois da mudança; eles passam a esperar 404 (regra mais rígida).

- [ ] **Step 3: Implementar.** Os arquivos `BackupPage`, `HealthPage` e os componentes deles ficam no repositório para a etapa 5. Só saem a rota e o item de menu.

- [ ] **Step 4: Rodar e ver passar** (backend acima, e `npx vitest run` no frontend)

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(plataforma): backup e saúde detalhada saem da área das empresas"
```

### Task 5: Pedido de LGPD por empresa

**Files:**
- Create: `backend/src/database/migrations/20261231_pedido_lgpd_por_empresa.ts`
- Modify: `backend/src/database/migrations/20261230_funcao_empresa_do_cliente.ts` (exporta o SQL da função para o `down` da migration nova; nada mais muda)
- Modify: `backend/src/modules/gdpr/gdpr.routes.ts`, `gdpr.controller.ts`, `gdpr.service.ts`, `gdpr.schema.ts` (crie, se não houver)
- Modify: `backend/src/middleware/rateLimit.ts` (`criarLimiteDoPedidoLgpd`)
- Modify: `backend/src/__tests__/helpers/usuarioDoApp.ts` (sai `FUNCAO_EMPRESA_DO_CLIENTE` do `GRANT`), `scripts/db-criar-usuario-app.sh` (sai o `GRANT` da função)
- Modify: `backend/src/shared/__tests__/semEmpresaComTrava.test.ts` (o teste do pedido antigo passa a usar a rota nova)
- Modify: `e2e-tests/api-and-ui.spec.ts:385` (rota nova)
- Create: `frontend/src/pages/legal/PedidoLgpdPage.tsx`; Modify: `frontend/src/App.tsx` (rota pública `/privacidade/:companyId`), `frontend/src/pages/admin/GdprDashboard.tsx` (ou o arquivo da tela LGPD), `frontend/src/pages/config/CompanyPage.tsx` (mostra o link com botão de copiar)
- Test: `backend/src/modules/gdpr/__tests__/pedidoPorEmpresa.test.ts`, `frontend/src/pages/legal/__tests__/PedidoLgpdPage.test.tsx`

**Interfaces:**
- Migration `20261231_pedido_lgpd_por_empresa`:
  - `up`: em `gdpr_requests`, `client_id` aceita nulo; entram `contact_name varchar(120)`, `contact_phone varchar(30)`, `contact_email varchar(255)` e `message text`; e `DROP FUNCTION app_empresa_do_cliente(uuid)`.
  - `down`: recria a função com o SQL exportado (e o `GRANT` com a mesma guarda de `pg_roles`), apaga as linhas com `client_id` nulo, volta `client_id` para `NOT NULL` e tira as quatro colunas.
- Rotas públicas, sem login, com `companyId` validado como UUID antes de ir ao banco:
  - `GET /api/gdpr/empresas/:companyId` → `200 { nome }` (de `companies.name`); id malformado ou inexistente → `404 { error: 'Vidraçaria não encontrada' }`.
  - `POST /api/gdpr/empresas/:companyId/pedidos`, corpo `{ nome: 1–120, telefone?: até 30, email?: e-mail válido, mensagem?: até 1000 }`, com telefone ou e-mail obrigatório:
    - sucesso → `201 { ok: true }`, sem nenhum id; o pedido nasce `PENDING` com `client_id` nulo, dentro de `runAsCompany(companyId)`;
    - corpo inválido → 400; empresa errada → o mesmo 404 do `GET`.
  - Limite: `criarLimiteDoPedidoLgpd(opcoes?: { pular?: (req) => boolean })` devolve o limitador (5 pedidos por IP a cada 60 min, Redis fora de teste, mesmo `createHandler` dos outros). A rota usa o padrão com `withTestBypass`.
- Rotas do ADMIN (com login), que continuam:
  - `GET /api/gdpr/requests`: passa a usar `leftJoin` com clients e a devolver também `contact_*` e `message`.
  - `POST /api/gdpr/requests/:id/vincular`, corpo `{ client_id }`: o pedido e o cliente precisam ser da empresa (`scoped`); se não, 404. Pedido que já tem cliente → 409.
  - processar um pedido sem cliente → `400 { error: 'Ligue o pedido a um cliente antes de processar.' }`. Recusar funciona sem cliente.
- Sai: `POST /api/gdpr/request-deletion` (vira 404).
- Frontend:
  - `/privacidade/:companyId` mostra "Pedir a exclusão dos meus dados — <nome>", o formulário e, depois de enviar, "Pedido enviado. A vidraçaria vai entrar em contato.";
  - na tela LGPD, um pedido sem cliente mostra o contato e o botão "Ligar a um cliente", que abre a busca de clientes de hoje;
  - na tela da empresa, aparece "Link para pedidos de privacidade" com `<origem>/privacidade/<companyId>` e um botão "Copiar".

- [ ] **Step 1: Escrever os testes do backend** (empresas A e B, com `criarEmpresaDeTeste`)
  - `'o pedido pelo link de A entra só em A'`: `POST /api/gdpr/empresas/<A>/pedidos` com `{ nome: 'Ana', telefone: '71999990000' }` → `201`, e o corpo é exatamente `{ ok: true }`. `GET /api/gdpr/requests` como ADMIN de A traz o pedido com `contact_name: 'Ana'` e `client_id: null`; como ADMIN de B, não traz.
  - `'empresa errada dá 404 igual'`: `'nao-e-uuid'` e um UUID que não existe → 404, com o mesmo corpo `{ error: 'Vidraçaria não encontrada' }`, tanto no `GET` quanto no `POST`.
  - `'o nome da vidraçaria aparece no link'`: `GET /api/gdpr/empresas/<A>` → `{ nome: <nome de A> }`.
  - `'corpo inválido dá 400'`: sem `nome`; sem telefone e sem e-mail; e-mail inválido; `mensagem` com 1001 caracteres.
  - `'ligar o pedido a um cliente'`: o ADMIN de A liga o pedido a um cliente de A → 200. Ligar a um cliente de B → 404. Ligar de novo → 409. Processar antes de ligar → 400. Processar depois de ligar segue o fluxo de hoje.
  - `'a rota antiga saiu'`: `POST /api/gdpr/request-deletion` → 404.
  - `'a função que procurava em todas as empresas saiu'`: `select to_regprocedure('app_empresa_do_cliente(uuid)')` → `null`. O `down` e o `up` da migration funcionam, e depois do `down` a função volta.
  - `'o limite barra o sexto pedido'`: num app Express só com `criarLimiteDoPedidoLgpd({ pular: () => false })` e uma rota que responde 201, cinco `POST` dão 201 e o sexto dá 429.
  - `'com a trava ligada, o pedido grava'`: com `carregarComoUsuarioDoApp`, o `POST` pelo link de A → 201, e a linha existe em A (consulta como superusuário).

- [ ] **Step 2: Escrever o teste do frontend** (`PedidoLgpdPage.test.tsx`, `api` mockado)
  - `'mostra o nome e envia o pedido para a empresa do link'`: com a rota `/privacidade/abc`, o `GET /gdpr/empresas/abc` devolve `{ nome: 'Vidraçaria Teste' }` e o nome aparece. Ao preencher e enviar, o `api.post` recebe `/gdpr/empresas/abc/pedidos` e os campos, e aparece "Pedido enviado. A vidraçaria vai entrar em contato.".
  - `'link errado mostra aviso'`: o `GET` dá 404, aparece "Vidraçaria não encontrada" e não há formulário.

- [ ] **Step 3: Rodar e ver falhar**

Run: `npx jest --runInBand src/modules/gdpr src/shared/__tests__/semEmpresaComTrava.test.ts` (backend) e `npx vitest run src/pages/legal` (frontend)
Expected: FAIL nos testes novos.

- [ ] **Step 4: Implementar** a migration, as rotas, o limite e as telas.

- [ ] **Step 5: Rodar e ver passar** (os mesmos comandos, mais `npx tsc --noEmit -p tsconfig.json` no backend)

- [ ] **Step 6: Commit**

```bash
git commit -m "feat(lgpd): pedido público por empresa, com formulário e ligação ao cliente"
```

### Task 6: Inscrição de push quando a pessoa troca de vidraçaria

**Files:**
- Create: `backend/src/database/migrations/20261231_funcao_liberar_endpoint_push.ts`
- Modify: `backend/src/modules/notifications/push.service.ts` (antes de procurar o `endpoint`, chama a função)
- Modify: `backend/src/__tests__/helpers/usuarioDoApp.ts` e `scripts/db-criar-usuario-app.sh` (`GRANT EXECUTE` guardado, como as outras)
- Test: `backend/src/modules/notifications/__tests__/pushEntreEmpresas.test.ts`

**Interfaces:**
- Produces:
  - `FUNCAO_LIBERAR_ENDPOINT_PUSH = 'app_liberar_endpoint_push(text)'`.
  - `app_liberar_endpoint_push(p_endpoint text) RETURNS integer`, `SECURITY DEFINER`, `VOLATILE`, `SET search_path = public, pg_temp`. Apaga de `push_subscriptions` as linhas com `endpoint = p_endpoint` e `company_id` diferente da empresa do contexto (`nullif(current_setting('app.company_id', true), '')::uuid`). Sem empresa no contexto, não apaga nada e devolve 0. Devolve quantas apagou. `REVOKE EXECUTE ... FROM PUBLIC`; `GRANT` ao `vidracaria_app` só se o papel existir.

- [ ] **Step 1: Escrever os testes**
  - `'o navegador passa de A para B'`: com `carregarComoUsuarioDoApp`, um usuário de A inscreve o endpoint `https://push.exemplo/x` → 201. Um usuário de B inscreve o mesmo endpoint → 201. Como superusuário, há uma linha só, de B.
  - `'sem empresa a função não apaga nada'`: como `vidracaria_app`, sem `app.company_id`, `select app_liberar_endpoint_push('https://push.exemplo/x')` → 0, e a linha de B continua.
  - `'a função é segura'`: `prosecdef = true`, `proconfig` com `search_path=public, pg_temp`, e `has_function_privilege('public', ..., 'EXECUTE') = false`. O `down` e o `up` funcionam.

- [ ] **Step 2: Rodar e ver falhar**

Run: `npx jest --runInBand src/modules/notifications/__tests__/pushEntreEmpresas.test.ts`
Expected: FAIL. A inscrição de B dá 400 (`23505`).

- [ ] **Step 3: Implementar.**

- [ ] **Step 4: Rodar e ver passar**

- [ ] **Step 5: Commit**

```bash
git commit -m "fix(push): inscrição funciona quando o navegador troca de vidraçaria"
```

### Task 7: Fechamento: suíte, README e PR

**Files:**
- Modify: `README.md`, com os números dos testes da última execução e uma linha sobre cada um destes:
  - os arquivos com login;
  - o script de mover;
  - o link de privacidade;
  - o `db-backup` com 14 dias.

- [ ] **Step 1: Rodar tudo**

Run:
- a suíte inteira do backend em segundo plano;
- `npx tsc --noEmit -p tsconfig.json` e `npx eslint .` no backend;
- no frontend, `npm test` e `npm run build`.

Expected:
- tudo passando;
- `eslint` com no máximo 58 avisos.

O `landing.test.tsx` às vezes estoura o tempo nesta máquina quando ela está ocupada. Se acontecer, rode o arquivo sozinho e anote no ledger e no PR. Não aumente o tempo limite.

- [ ] **Step 2: README e commit**

```bash
git commit -m "docs: README da etapa 4"
```

- [ ] **Step 3: Push e PR.** O PR leva:
  - os números de testes que rodaram de verdade;
  - o que não foi testado: o caminho do S3 (a CI não tem MinIO) e o limite de pedidos com Redis (o teste usa memória);
  - quais testes mudaram porque a regra ficou mais rígida;
  - os passos da VPS abaixo;
  - a volta, se algo der errado.

A volta:
- `migrate:down` das três migrations desta parte, uma por vez, da mais nova para a mais velha;
- volte o código para o commit de antes e rode `docker compose build backend frontend && docker compose up -d backend frontend`;
- os arquivos já movidos continuam em `uploads/companies/<id>/legado/`. O script não tem volta automática; o PR diz isso.

```bash
cd /root/vidracaria-app
git pull
docker compose build backend frontend
B=/root/backups-manuais/antes-etapa4-$(date +%Y%m%d_%H%M%S).dump
docker exec vidracaria-db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$B" && chmod 600 "$B"
docker exec -i vidracaria-db pg_restore -f /dev/null < "$B" && echo "backup inteiro"
docker run --rm -v vidracaria_uploads:/u -v /root/backups-manuais:/b alpine tar czf /b/uploads-antes-etapa4-$(date +%Y%m%d_%H%M%S).tgz -C /u .
docker compose --profile tools run --rm migrate npm run knex -- migrate:list
docker compose --profile tools run --rm migrate
docker compose up -d backend frontend
docker compose exec backend node dist/database/scripts/moverArquivosParaEmpresa.js
# confira o relatório; se estiver certo:
docker compose exec backend node dist/database/scripts/moverArquivosParaEmpresa.js --aplicar
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3333/health/detailed
docker compose logs --since 5m backend | grep -iE "erro|error" | tail -20
```

O esperado é `200` no primeiro `curl` e `401` no segundo, porque ele vai sem login.

Depois, no sistema:
- abra um orçamento com imagem e um cliente com anexo, se houver;
- abra `https://xn--kmvidraaria-s9a.com.br/privacidade/00000000-0000-4000-8000-000000000001`.

Push e PR vão direto, sem pedir. Espere a CI. Não junte o PR.
