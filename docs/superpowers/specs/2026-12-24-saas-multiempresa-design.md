# Desenho: vidracaria-app como SaaS para várias vidraçarias

Data: 24/12/2026. Status: aguardando aprovação do Maicon.

## 1. Intenção

Hoje o sistema foi feito para uma vidraçaria só (KM Vidraçaria). A KM não
fechou com o Maicon e não é mais cliente. O Maicon quer vender o sistema para
vidraçarias, por assinatura mensal cobrada por fora. Cada vidraçaria vê só os
próprios dados. Acima de todas existe um admin da plataforma, que só o Maicon
usa.

Os dados que estão hoje em produção são só testes. Eles são apagados, e o
sistema começa limpo. Ficam só a tabela de preços, os modelos de produto e os
parâmetros, que viram a tabela inicial de toda vidraçaria nova.

O endereço continua o mesmo (xn--kmvidraaria-s9a.com.br). A página pública
deixa de ser o site de vendas da KM e passa a apresentar o sistema.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
- Várias vidraçarias no mesmo sistema, no mesmo banco, cada uma isolada.
- Painel da plataforma, só do Maicon: cadastrar vidraçaria, bloquear e
  desbloquear, ver números de uso, entrar no sistema de uma vidraçaria para dar
  suporte.
- Apagar os dados de teste de produção e manter preços, modelos e parâmetros
  como tabela inicial.
- Página pública com as informações do sistema, no lugar do site da KM.

**Não-objetivos (fora deste projeto)**
- Cadastro feito pela própria vidraçaria, período de teste, pagamento online.
- Planos com limites (número de usuários, de orçamentos etc.).
- Endereço separado por empresa (subdomínio).
- Um mesmo usuário em mais de uma empresa.

**Anti-objetivos (se acontecer, o projeto falhou, mesmo que "funcione")**
- Qualquer dado de uma vidraçaria aparecer para outra: lista, busca, PDF,
  foto, cache, notificação, sugestão da IA.
- Perder a tabela de preços atualizada (com a planilha de Salvador) na limpeza.
- Sobrar nome, telefone ou serviços da KM em alguma tela, PDF ou mensagem.
- O Maicon entrar no sistema de uma vidraçaria sem que isso fique registrado.

## 3. Restrições

- Uma VPS só, já com 61% da memória e 48% do swap em uso. Nada de um container
  por empresa.
- O app já se conecta ao banco com um usuário sem superpoderes
  (`vidracaria_app`, sem `BYPASSRLS`, sem ser dono das tabelas). Migrations
  rodam com o superusuário pelo serviço `migrate` do compose.
- A suíte atual tem 65 arquivos e 627 testes. Todos precisam continuar
  passando. Não se apaga teste nem se afrouxa regra para a CI passar.
- Cada etapa vira um PR que o Maicon junta. Nada direto na `main`.
- Desenvolvedor único: as etapas precisam ser pequenas o bastante para revisar
  e publicar uma de cada vez.

## 4. Como está hoje (o que o projeto mexe)

- 33 tabelas, nenhuma com marca de empresa. Cerca de 370 pontos em 29 arquivos
  de serviço e jobs leem ou gravam no banco. Os serviços importam `db`
  direto de `backend/src/config/database.ts`.
- Numeração global: `budget_number_seq`, `order_number_seq`, `client_code_seq`.
- Campos únicos no sistema todo: `users.email`, `clients.code`,
  `clients.phone` (este impede duas vidraçarias de cadastrar o mesmo cliente),
  `push_subscriptions.endpoint`.
- `company_settings` tem uma linha só. `system_parameters` usa `key` como
  chave primária. Preços (`glass_prices`, `accessories`, `labor_prices`,
  `product_templates`, `template_items`) são uma lista só.
- O cache das rotas (`backend/src/middleware/cache.ts`) monta a chave só com a
  URL. Duas empresas pedindo `/api/config/glass-prices` receberiam a mesma
  resposta.
- Arquivos (MinIO e pasta `uploads`) ficam sem separação: `attachments/<nome>`.
- Jobs do Bull (PDF, imagens) recebem só o id do orçamento ou do item.
- Aprendizado da IA (`ai_learning_logs`, `budget_examples`, RAG) é um só.
- O token JWT leva `userId`, `role` e `teamMemberId`. O contexto da requisição
  (`backend/src/shared/asyncContext.ts`) guarda `requestId` e `userId`.
- O registro de auditoria guarda só alterações (PUT/PATCH/DELETE) de algumas
  rotas.

## 5. Formas consideradas

1. **Um banco, coluna `company_id` em cada tabela, filtro no código e trava no
   banco (RLS).** Uma atualização para todos. O painel da plataforma lista
   empresas com uma consulta simples. Mexe em quase todo o backend, e a trava
   precisa de testes cuidadosos.
2. **Um schema do Postgres por empresa.** O código quase não muda, mas cada
   migration roda N vezes, o Knex lida mal com troca de schema por requisição
   (um erro mostra a empresa errada, sem trava), e o painel da plataforma fica
   difícil.
3. **Uma cópia do sistema por empresa.** Quase nenhuma mudança de código, mas
   cada cliente é uma instalação nova e a VPS não aguenta a memória.

**Escolhida pelo Maicon: a 1.** É a única que cresce sem multiplicar trabalho
e que tem uma trava no próprio banco.

## 6. Decisões do Maicon

- O Maicon cadastra cada vidraçaria. A cobrança é por fora (PIX ou boleto).
- O Maicon quer entrar no sistema de cada vidraçaria para dar suporte. Ele
  sempre avisa o cliente antes. O sistema também registra cada acesso.
- Forma de construir: a 1 (um banco com `company_id`).
- A KM não é mais cliente. Os dados de produção são só testes: apagar e
  começar limpo.
- O endereço continua o mesmo. As informações da página pública mudam: saem as
  da KM.

## 7. O desenho

Onde está escrito "(proposta)", foi decisão minha, aceita pelo Maicon sem
objeção. Onde está "(a definir pelo construtor)", é escolha técnica livre
dentro das regras dadas.

### 7.1 Empresas

Tabela nova `companies`: `id` (uuid), `name`, `cnpj`, `status`
(`ATIVA` | `BLOQUEADA`), `blocked_reason`, `created_at`, `updated_at`,
`deleted_at`.

**Empresa modelo (proposta).** A migration cria uma empresa oculta, "Modelo
da plataforma" (`is_template = true`), que fica com a tabela de preços, os
modelos de produto, os exemplos de orçamento e os parâmetros que já existem.
Ela não aparece na lista de clientes do painel, não tem usuários além do
usuário de suporte e não pode ser bloqueada nem apagada. Para mudar a tabela
inicial, o Maicon entra nela pelo acesso de suporte (7.7) e usa as telas de
preços de sempre. Isso evita criar telas novas só para a tabela base.

### 7.2 Marca da empresa em cada dado

- Toda tabela de dados ganha `company_id uuid not null references companies`.
  Isso vale para as 33 tabelas de hoje, exceto as listadas abaixo como globais.
  Inclui `company_settings`, `system_parameters`, as de preços, as da IA,
  `audit_logs`, `notifications`, `push_subscriptions`, `consents`,
  `gdpr_requests`, `fiscal_*`, `reference_photos`, `attachments`.
- **Globais (sem `company_id`):** tabelas do Knex (`knex_migrations*`) e as
  tabelas novas da plataforma (seção 7.6).
- `audit_logs.company_id` aceita nulo só para ações da plataforma que não são
  de empresa nenhuma.
- Índice em `company_id` em toda tabela grande (orçamentos, itens, OS,
  clientes, pagamentos, agenda, auditoria). Os índices compostos de hoje que
  servem para listas passam a começar por `company_id`.
- `system_parameters`: a chave primária passa de `key` para
  `(company_id, key)`.
- `company_settings`: uma linha por empresa, com `company_id` único.

### 7.3 Campos únicos

- `users.email` continua único no sistema todo. É pelo e-mail que o login sabe
  a empresa (proposta).
- `clients.phone` vira único por `(company_id, phone)`.
- `clients.code` vira único por `(company_id, code)`.
- Número de orçamento e de OS: únicos por `(company_id, number)`.
- `push_subscriptions.endpoint` continua único (é do navegador).

### 7.4 Numeração por empresa

Cada empresa conta do 1: orçamento, OS e código do cliente.

Proposta: tabela `company_counters (company_id, name, value)`. O próximo número
sai com `UPDATE ... SET value = value + 1 RETURNING value`, dentro da mesma
transação que grava o orçamento ou a OS. A trava de linha do Postgres evita
dois números iguais em gravações simultâneas. Como os dados de teste são
apagados, todo contador começa em 1.

As sequências globais ficam no banco até o fim do projeto e são removidas numa
migration final.

### 7.5 Isolamento: filtro no código e trava no banco

**Contexto da requisição.** O token passa a levar `companyId`. O middleware de
autenticação coloca o `companyId` no contexto da requisição (`asyncContext`).

**Trava no banco (RLS).** Em cada tabela com `company_id`:

```sql
ALTER TABLE <t> ENABLE ROW LEVEL SECURITY;
CREATE POLICY isolamento_empresa ON <t>
  USING (company_id = nullif(current_setting('app.company_id', true), '')::uuid)
  WITH CHECK (company_id = nullif(current_setting('app.company_id', true), '')::uuid);
```

- Sem `app.company_id` definido, a política não devolve nenhuma linha e
  recusa gravações. Na dúvida, o banco fecha.
- O app (`vidracaria_app`) não é dono das tabelas e não tem `BYPASSRLS`, então
  a política vale para ele. O superusuário (migrations, manutenção) passa por
  cima, como deve.

**Como o `app.company_id` chega ao banco.** O pool do Knex reaproveita
conexões entre requisições. Um `SET` comum numa conexão vazaria para a próxima
requisição. Por isso a configuração precisa valer só dentro de uma transação
(`set_config('app.company_id', $1, true)`).

Nem tudo que é demorado roda em job hoje: `/budgets/parse` chama a IA dentro
da requisição, e os relatórios PDF e Excel do financeiro são montados na
requisição. Com o pool de 10 conexões, uma transação aberta durante a
requisição inteira esgotaria o pool com poucas chamadas lentas.

Regras do mecanismo (a forma exata fica a definir pelo construtor):
- Nenhum `SET` fora de transação.
- Uma requisição nunca enxerga o `app.company_id` de outra.
- **Nenhuma conexão fica presa enquanto se espera a IA, um serviço externo ou
  a montagem de um arquivo.** A transação com `app.company_id` envolve só o
  trabalho no banco.
- Transação sempre fechada, inclusive em erro.
- O `companyId` vem do `asyncContext`. Os 370 pontos não devem precisar mudar
  de assinatura (proposta: o `db` exportado por
  `backend/src/config/database.ts` cuida disso a partir do contexto).

**Consultas antes de existir empresa.** Login (busca de usuário por e-mail),
renovação do token (usuário por id), a checagem "esta empresa está
bloqueada?" e o cadastro de uma vidraçaria nova acontecem sem
`app.company_id`. Com a trava ligada, elas veriam 0 linhas. Proposta: funções
SQL pequenas, `SECURITY DEFINER`, criadas pelo superusuário, cada uma fazendo
só uma coisa (buscar usuário para login por e-mail, buscar usuário por id para
renovação, ler o status da empresa, criar empresa com o primeiro ADMIN). O
usuário do app só recebe permissão de executá-las. A tabela `users` continua
com a trava.

**Filtro no código também.** A trava do banco é a rede de segurança, não o
único filtro. Toda inserção grava `company_id` do contexto. Consultas de
serviços continuam claras sobre a empresa, para que o código seja legível e os
testes de unidade (que usam mocks e não passam pelo banco) também cubram o
isolamento.

**Jobs.** Todo job do Bull leva `companyId` no payload. O processador abre o
mesmo tipo de transação com `app.company_id` antes de tocar no banco. Job sem
`companyId` falha e é registrado no log.

**Cache.** A chave do cache passa a incluir o `companyId`:
`<prefixo>:<companyId>:<url>`. A invalidação limpa só a empresa que alterou.

**Arquivos.** Hoje `app.ts` serve `/uploads` sem login nenhum
(`express.static`), com nomes fáceis de adivinhar (`<data>_<nome>`). Isso já é
um risco com uma empresa só e vira vazamento com várias.
- Arquivos novos vão para `companies/<companyId>/...` no MinIO e na pasta
  `uploads`. Os de hoje são testes e saem na limpeza (seção 8).
- Todos os arquivos passam a ser servidos só por uma rota
  com login que confere se o arquivo é da empresa de quem pede. O
  `express.static` de `/uploads` sai.
- O frontend hoje mostra imagens com `<img src=url>`, que não leva o token.
  Ele passa a buscar o arquivo com login, ou a usar links assinados de curta
  duração (a forma fica a definir pelo construtor).
- Nenhum arquivo precisa abrir para o cliente final sem login. A mensagem de
  WhatsApp de hoje leva só texto, sem link (`useBudget.ts`, `finance.service.ts`).
- O certificado fiscal não pode ficar dentro de `uploads`. A tela de
  configuração hoje sugere `/uploads/certs/certificado.pfx`, que é público.
  Ele vai para uma pasta privada por empresa, fora de qualquer rota pública.

**Backup e saúde do sistema.** Hoje o app tem um backup próprio
(`backup.service.ts`, `pg_dump` com o usuário do app), agendado toda noite
pelo `node-cron` em `index.ts` e acionável por qualquer ADMIN em
`POST /api/maintenance/backup` (tela `BackupPage`). Com a trava ligada, esse
backup sai vazio ou falha sem aviso. E mesmo hoje ele daria a um ADMIN de
empresa os dados de todas.
- Proposta: o backup do banco inteiro e as rotas `/health/detailed` e
  `/health/metrics` (tela `HealthPage`) saem da área das empresas e vão para o
  painel da plataforma.
- O agendamento noturno do app sai. O backup automático passa a ser só o
  serviço `db-backup` do compose, que usa o superusuário e não depende da
  trava.
- Exportar os dados de uma empresa só fica para depois (fora deste projeto).

**Pedido público de exclusão de dados (LGPD).** `POST
/api/gdpr/request-deletion` não tem login, então não tem empresa. Proposta: o
link público passa a incluir a empresa (ex.: `/privacidade/<id da empresa>`),
e o pedido vai para ela. O sistema não procura o cliente em todas as empresas,
porque isso revelaria em quais vidraçarias a pessoa é cliente.

**IA.** O aprendizado, os exemplos e a busca RAG passam a filtrar por empresa.
Cada vidraçaria aprende só com os próprios orçamentos (proposta). Os preços de
mercado gerais (`marketPrices.ts`) continuam iguais para todas.

### 7.6 Admin da plataforma

**Login separado (proposta).** Tabela nova `platform_admins` (`id`, `name`,
`email`, `password_hash`, `created_at`). Sem `company_id`. Login em
`/plataforma/login`, com token próprio (`scope: 'platform'`), que não serve
nas rotas das empresas. O primeiro admin da plataforma é criado por um script
rodado na VPS (como `db-criar-usuario-app.sh`). Não há tela para criar outros.

**O que o painel faz:**
- **Lista de empresas:** nome, CNPJ, status, número de usuários, orçamentos e
  OS, data do último acesso.
- **Cadastrar vidraçaria:** nome, CNPJ, nome e e-mail do dono. Numa transação
  só, o sistema cria a empresa, a linha de `company_settings`, os contadores,
  uma cópia da tabela inicial da empresa modelo (`glass_prices`,
  `accessories`, `labor_prices`, `product_templates` com `template_items`,
  `budget_examples`, `system_parameters`), o usuário de suporte oculto e o
  usuário ADMIN da empresa (proposta: copiar a tabela inicial, para a empresa
  nova não começar vazia). Na cópia, as referências entre tabelas
  (`template_items` → acessórios e vidros, `budget_examples` → modelos e
  vidros) apontam para as cópias novas, não para as da empresa modelo. A senha temporária aparece uma vez só para o Maicon, e o
  usuário é obrigado a trocá-la no primeiro login (proposta).
- **Bloquear e desbloquear:** com motivo. Empresa bloqueada não consegue fazer
  login. Quem já está logado recebe 403 com a mensagem "Acesso suspenso. Fale
  com o suporte." na próxima requisição. Os dados continuam guardados.
- **Entrar para suporte:** ver 7.7.

**Rotas da plataforma.** Ficam em `/api/plataforma/*`. Para listar números de
todas as empresas, as consultas da plataforma precisam passar pela trava do
banco. (A definir pelo construtor. Duas saídas aceitáveis: uma função SQL
`SECURITY DEFINER` só para os totais do painel, ou consultas que definem
`app.company_id` de uma empresa por vez. Não é aceitável dar `BYPASSRLS` ao
usuário do app.)

### 7.7 Entrar no sistema de uma vidraçaria (suporte)

- No painel, o Maicon escolhe a empresa e clica em "Entrar para suporte".
- Cada empresa tem um usuário oculto "Suporte da plataforma" (proposta),
  criado junto com a empresa (para a empresa modelo, pela migration). Ele tem
  `is_platform_support = true`, papel ADMIN e nenhuma senha (não entra pelo
  login normal). Não aparece nas listas de usuários, nas contagens nem nas
  notificações. Assim, o que exige um `userId` (`/auth/me`,
  `order_events.user_id`, `gdpr_requests.processed_by`, auditoria) funciona sem
  caso especial, e nada fica no nome do ADMIN da vidraçaria.
- O sistema emite um token de empresa para esse usuário, com `companyId` da
  vidraçaria, `supportBy: <id do admin da plataforma>` e validade de 1 hora,
  sem renovação automática.
- Fica gravado em `platform_access_logs`: admin, empresa, início, fim (ao sair
  ou quando o token vence), IP.
- Durante o acesso de suporte, **toda** gravação (POST, PUT, PATCH, DELETE, em
  qualquer rota) vai para `audit_logs` com a marca de suporte (`support_by`).
  Fora do suporte, a auditoria continua como hoje.
- Enquanto o acesso durar, aparece uma faixa no topo da tela: "Suporte da
  plataforma acessando". Ela aparece para o Maicon. Os usuários da empresa
  veem um aviso no painel inicial com os acessos de suporte dos últimos 30 dias
  (proposta: assim a vidraçaria consegue conferir quando houve acesso, sem
  depender só do aviso do Maicon).
- O contrato com cada vidraçaria precisa dizer que o suporte pode acessar os
  dados. Isso é com o Maicon, não com o código.

### 7.8 Tela das vidraçarias

Para quem usa o sistema na vidraçaria, quase nada muda: o mesmo login, as
mesmas telas, os mesmos papéis (ADMIN, GERENTE, VENDEDOR, INSTALADOR). O nome
da empresa aparece no topo. O PDF do orçamento usa os dados da empresa de quem
gerou.

### 7.9 Página pública

O endereço continua o mesmo. Saem da página pública, das telas, do PDF e das
mensagens tudo o que é da KM: nome, telefone, WhatsApp, serviços em Salvador,
textos de SEO (`frontend/src/config/site.ts` e `frontend/src/pages/landing`).
A página passa a apresentar o sistema para vidraçarias, com o botão de entrar.

O texto e o contato da página nova são do Maicon (nome da plataforma, o que
dizer, WhatsApp de contato). Até ele mandar, o construtor usa uma página
simples, com o nome provisório "Sistema para Vidraçarias", uma frase sobre o
sistema e o botão de entrar, sem telefone.

Proposta: esta troca sai num PR pequeno e separado, antes da etapa 1, porque
hoje o site no ar ainda mostra a KM.

## 8. Limpeza dos testes e migração

**Limpeza (antes da etapa 1).** Um script rodado na VPS, com o superusuário,
depois de um backup completo:
- Apaga de verdade (não é exclusão lógica) os dados de teste: clientes,
  contatos, obras, orçamentos e itens, OS e eventos, medições, compras,
  agenda, instalações (fotos e assinaturas), pagamentos, anexos, fotos de
  referência, notas fiscais, notificações, inscrições de push, consentimentos
  e pedidos de LGPD, auditoria, aprendizado da IA (`ai_learning_logs`),
  equipe e usuários.
- Apaga os arquivos de teste no MinIO e na pasta `uploads`.
- Mantém: `glass_prices`, `accessories`, `labor_prices`, `product_templates`,
  `template_items`, `budget_examples`, `system_parameters`,
  `company_settings` (com os campos da KM apagados) e `fiscal_config` sem o
  certificado.
- Zera as sequências de numeração.
- Mostra, antes de apagar, quantas linhas tem cada tabela, e pede
  confirmação. Mostra, depois, as contagens de novo.
- O admin de hoje (`admin@vidracaria.com`) é apagado junto. Quem passa a
  entrar é o admin da plataforma (7.6).

Proposta: o script fica no repositório (`scripts/`), testado antes numa cópia
do banco de produção. A confirmação exige digitar uma palavra, para não rodar
sem querer.

**Migração (etapa 1 em diante)**, cada passo numa migration:
1. Criar `companies` e a empresa modelo. Adicionar `company_id` aceitando nulo,
   preencher o que sobrou da limpeza com o id da empresa modelo, depois tornar
   `not null`.
2. Ajustar campos únicos e criar os contadores, começando em 1.
3. Ligar a trava do banco (RLS), só depois que o código já define
   `app.company_id` em toda requisição e todo job.

Antes de cada passo em produção: backup do banco (o `db-backup` já existe).
Cada migration precisa de um `down` que funcione.

**Sem cliente em produção durante o projeto.** Como não há vidraçaria usando
o sistema agora, as etapas podem ir para produção sem janela de manutenção.
Mas a primeira vidraçaria real só entra depois da etapa 5 (painel).

## 9. Testes

- Os 627 testes atuais continuam passando.
- **Testes de isolamento por módulo:** criar empresas A e B. Para cada rota de
  lista, detalhe, edição e exclusão, B não vê, não edita e não apaga o que é
  de A (404, não 403, para não revelar que o id existe).
- **Teste da trava do banco:** com o usuário do app e sem `app.company_id`,
  `select` em qualquer tabela com `company_id` devolve 0 linhas e `insert`
  falha.
- **Teste de vazamento entre requisições:** duas requisições simultâneas de
  empresas diferentes usando o mesmo pool nunca veem os dados uma da outra.
- **Cache:** A e B pedem a mesma rota com cache e recebem respostas diferentes.
- **Jobs:** PDF e imagem da empresa B são gerados com os dados de B.
- **Numeração:** A e B começam no 1. Gravações simultâneas na mesma empresa não
  repetem número.
- **Arquivos:** `/uploads/<nome>` sem login não abre nada. Usuário de B não
  abre arquivo de A, nem sabendo o nome.
- **Backup e saúde:** ADMIN de empresa não consegue disparar backup nem ver
  `/health/detailed` e `/health/metrics`.
- **Plataforma:** token da plataforma não abre rotas de empresa e
  vice-versa. Empresa bloqueada não entra. Acesso de suporte gera registro,
  vence em 1 hora e toda gravação feita nele aparece na auditoria. O usuário
  oculto de suporte não aparece em listas nem contagens.
- **Migração:** rodar as migrations numa cópia do banco com dados e conferir
  que os totais por tabela batem antes e depois.

## 10. Etapas (um PR cada)

0. **Antes de tudo (PR pequeno):** página pública sem a KM (7.9) e o script
   de limpeza dos testes (seção 8).
1. **Base:** `companies`, empresa modelo, `company_id` em todas as tabelas. O
   sistema funciona igual.
2. **Contexto e filtros:** `companyId` no token e no contexto, inserções com
   `company_id`, filtros nos serviços (inclusive IA e RAG), cache, jobs,
   campos únicos, contadores, funções de login sem empresa.
3. **Trava do banco:** `app.company_id` nas transações e as políticas RLS.
   Testes de isolamento e de vazamento.
4. **Arquivos e o resto da área pública:** arquivos por empresa e com login,
   certificado fiscal em pasta privada, backup e saúde para a plataforma,
   pedido de LGPD por empresa.
5. **Painel da plataforma:** login separado, lista, cadastro de vidraçaria
   com cópia dos preços, bloqueio.
6. **Suporte:** usuário oculto de suporte, entrar na empresa, registro dos
   acessos, auditoria completa durante o suporte, faixa e aviso. No fim,
   remoção das sequências globais.

A ordem é de propósito:
- 2 antes de 3: ligar a trava antes do código definir a empresa deixaria o
  sistema vazio para todo mundo.
- Todo o isolamento (1 a 4) vem antes do painel (5). Como só o painel cadastra
  vidraçaria, nenhuma segunda empresa entra antes de os dados, os arquivos e a
  IA estarem separados.

## 11. Riscos

- **Esquecer um ponto** (um serviço, um job, uma rota de arquivo). A trava do
  banco cobre o banco. Não cobre cache, arquivos e Redis, que têm testes
  próprios.
- **Conexões presas:** se a transação com `app.company_id` envolver uma
  chamada à IA ou a montagem de um relatório, poucas requisições lentas
  esgotam o pool de 10 conexões. A regra da seção 7.5 evita isso. Precisa de
  teste com chamadas lentas simuladas.
- **Funções `SECURITY DEFINER`** passam por cima da trava. Cada uma precisa
  fazer uma coisa só, com `search_path` fixo, e ter teste próprio.
- **Desempenho:** consultas grandes passam a filtrar por `company_id`. Índices
  da seção 7.2 resolvem.
- **Erro na política RLS** pode deixar tudo vazio. Por isso a etapa 3 vem
  depois da 2 e é testada numa cópia do banco de produção antes.

## 12. Fica com o construtor

- O mecanismo exato da transação por requisição (seção 7.5), dentro das regras.
- Como as consultas da plataforma passam pela trava (seção 7.6), dentro das
  saídas aceitáveis.
- Nomes de arquivos, rotas internas e componentes.
- A ordem interna de cada etapa.
