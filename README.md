# 🏗️ Sistema de Gestão para Vidraçaria OS (ERP/CRM)

[![CI](https://github.com/MDProgramado/vidracaria-app/actions/workflows/ci.yml/badge.svg)](https://github.com/MDProgramado/vidracaria-app/actions/workflows/ci.yml)

**Vidraçaria OS** é um sistema completo e moderno de gestão empresarial (ERP/CRM) desenvolvido sob medida para vidraçarias. O sistema cobre todo o ciclo de vida operacional: inteligência de orçamento com Processamento de Linguagem Natural (NLP), sugestão de preços por IA (OpenRouter) com perfil de preço e revisão manual, recálculo automático por M² com arredondamento comercial, agendamento de visitas técnicas, fluxo de produção visual (Kanban), geração automática de lista de compras com margem de perda de 10%, aplicativo PWA mobile para instaladores com captura de fotos e assinatura digital touch, e gestão financeira com cobrança via WhatsApp.

---

## 📚 Sumário
- [📋 Módulos Implementados](#-módulos-implementados)
- [🤖 Sugestão de Preços com IA](#-sugestão-de-preços-com-ia)
- [💲 Tabela de Preços (Salvador/BA)](#-tabela-de-preços-salvadorba)
- [🛠️ Tech Stack](#️-tech-stack)
- [⚙️ Pré-requisitos](#️-pré-requisitos)
- [🚀 Como Iniciar (Desenvolvimento)](#-como-iniciar-desenvolvimento)
- [🐳 Deploy em Produção (Docker Zero Downtime)](#-deploy-em-produção-docker-zero-downtime)
- [🧪 Guia Completo de Testes](#-guia-completo-de-testes)
  - [1. Testes Unitários e de Integração no Backend (Jest)](#1-testes-unitários-e-de-integração-no-backend-jest)
  - [2. Testes de Unidade no Frontend (Vitest)](#2-testes-de-unidade-no-frontend-vitest)
  - [3. Checklist Funcional End-to-End (`run_checklist.js`)](#3-checklist-funcional-end-to-end-run_checklistjs)
  - [4. Testes de Carga e Estresse (Artillery)](#4-testes-de-carga-e-estresse-artillery)
- [🔒 Variáveis de Ambiente](#-variáveis-de-ambiente)
- [🔑 Credenciais Padrão](#-credenciais-padrão)
- [📐 Regras de Negócio Críticas (Anti-Requisitos)](#-regras-de-negócio-críticas-anti-requisitos)
- [📂 Estrutura do Projeto](#-estrutura-do-projeto)

---

## 📋 Módulos Implementados

| # | Módulo | Descrição |
|---|--------|-----------|
| 1 | **Autenticação & RBAC** | Login/Logout com JWT (access 15min + refresh 7d), bcrypt 12 rounds |
| 2 | **Clientes** | CRUD completo de clientes PF/PJ com busca rápida e gestão LGPD |
| 3 | **Configurações & Tabela de Preços** | Cadastro de vidros, perfis de alumínio, ferragens, mão de obra, templates e perfil de preço (Econômico/Padrão/Premium) |
| 4 | **Orçamentos Inteligentes** | Assistente NLP por texto livre, calculadora de M² com arredondamento, sugestão de preços por IA para itens sem preço cadastrado, PDF e revisão manual de preços sugeridos |
| 5 | **Visitas Técnicas** | Agendamento e medição técnica no local com câmera integrada |
| 6 | **Produção (Kanban)** | Quadro visual drag-and-drop de OS e geração de lista de compras (+10% perda) |
| 7 | **Agenda Visual** | Calendário semanal/mensal com alocação de instaladores e técnicos |
| 8 | **Gestão de Equipe** | Cadastro de instaladores, técnicos e vendedores |
| 9 | **Baixa de Instalação (PWA)** | App móvel com upload de fotos da instalação finalizada e assinatura touch |
| 10 | **Financeiro & Cobrança** | Contas a receber, histórico de pagamentos e link de cobrança WhatsApp |

---

## 🤖 Sugestão de Preços com IA

Quando um orçamento é gerado pelo assistente NLP (`POST /api/budgets/parse`), a IA sugere preços realistas para itens **sem preço cadastrado no banco** (vidros, acessórios e mão de obra):

- **Provedor:** OpenRouter (`openai/gpt-4o-mini` por padrão, ou o modelo configurado em `OPENROUTER_MODEL`), ativado quando `AI_PROVIDER=openrouter`.
- **Contexto estruturado:** parâmetros extraídos pelo parser + tabela de preços de referência de mercado (`marketPrices.ts`) + perfil de preço da empresa.
- **Perfil de preço:** `ECONOMICO` (0.85×), `PADRAO` (1.0×) e `PREMIUM` (1.2×), configurável em **Configurações → Empresa → Perfil de Preço** e aplicado sobre as respostas da IA.
- **Sem estimativa quando a IA falha:** se o provedor não for `openrouter`, não houver chave `OPENROUTER_API_KEY` ou a chamada falhar/expirar, `suggestPrices` retorna `null` e o item permanece sem preço — o vidraceiro preenche manualmente (nenhum preço é inventado, ANTI-001).
- **Revisão obrigatória:** itens com `ai_suggested = true` exibem o selo "🤖 Preço sugerido" na página do orçamento. O vidraceiro pode clicar em **Ajustar** para editar o preço manualmente (`PUT /api/budget-items/:id`), o que remove a flag `ai_suggested`. Enquanto houver itens não revisados, um alerta é exibido.
- **Segurança:** preço cadastrado no banco **nunca** é sobrescrito (ANTI-001) e itens só podem ser alterados em orçamentos em elaboração (ANTI-005).

---

## 💲 Tabela de Preços (Salvador/BA)

Os preços padrão de vidros, acessórios e mão de obra ficam em
[`backend/src/database/data/tabelaPrecosSalvador.ts`](backend/src/database/data/tabelaPrecosSalvador.ts)
(referência SINAPI-BA out/2026 + mercado de Salvador). Cada item diz de onde veio o valor:
direto da planilha, meio de uma faixa, regra da planilha (venda = custo ÷ 0,60) ou mantido
do sistema (quando a planilha não cobre o item).

- **Banco novo:** os seeds já usam essa tabela (`npm run seed:dev`).
- **Banco existente:** o script compara pelo nome e mostra o que mudaria, sem gravar:
  ```bash
  cd backend
  npm run precos:atualizar:dev               # simulação
  npm run precos:atualizar:dev -- --aplicar  # grava
  ```
  Em produção, depois do build: `npm run precos:atualizar -- --aplicar`.
  O script não apaga nada, não mexe nos itens que a planilha não cobre e não altera
  orçamentos já emitidos.
- Revalide os valores a cada 60–90 dias (vidro e alumínio variam com câmbio).

### Como o orçamento calcula
- **Área (m²):** cada lado é arredondado para cima no múltiplo configurado em
  *Parâmetros → Arredondamento CM* (padrão 0,5 cm; use 5 para "múltiplos de 5 cm" do temperado).
  O m² final é arredondado para cima em 2 casas.
- **Metro linear:** (L + H) × multiplicador do modelo. Mão de obra por metro linear usa a largura (L).
- **Por folha:** número de folhas × valor do modelo (ex.: 1 puxador por folha).
- **Quantidade:** "2 janelas" ou "2un" multiplica área, acessórios e mão de obra.
- **Vidro:** escolhido pela cor do texto (fumê, verde, jateado...). Sem cor, usa o incolor.

---

## 🛠️ Tech Stack

### Frontend
- **Framework:** React 18 (Vite), TypeScript
- **Estilização:** TailwindCSS v4, Lucide React Icons
- **Gerenciamento de Estado:** Zustand
- **Roteamento & Gráficos:** React Router DOM, Recharts
- **Recursos Mobile:** PWA (Progressive Web App) offline/online, React Signature Canvas
- **Landing page:** GSAP (ScrollTrigger) e Three.js (React Three Fiber), carregados só na página pública
- **Testes:** Vitest + React Testing Library

### Backend
- **Runtime & Framework:** Node.js v20+, Express, TypeScript
- **Persistência de Dados:** Knex.js (Query Builder) + PostgreSQL
- **Filas & Cache:** BullMQ + Redis
- **Segurança & Validação:** Zod, Helmet, Express Rate Limit, bcrypt
- **IA (Sugestão de Preços):** OpenRouter Chat Completions (JSON), tabela de preços de referência local
- **Logs & Monitoramento:** Winston (Logs estruturados)
- **Testes:** Jest + Supertest

### Infraestrutura & DevOps
- **Contêineres:** Docker & Docker Compose
- **Process Manager:** PM2 (Cluster Mode com 2 workers)
- **Storage:** MinIO / AWS S3 para fotos e PDFs
- **Testes de Carga:** Artillery

---

## ⚙️ Pré-requisitos

Antes de iniciar, certifique-se de ter instalado em sua máquina:
- **Node.js** (v20.0.0 ou superior)
- **npm** (v10.0.0 ou superior)
- **Docker** & **Docker Compose**
- **Git**

---

## 🚀 Como Iniciar (Desenvolvimento)

### 1. Clonar o Repositório e Configurar Ambiente
```bash
git clone <url-do-repositorio> vidracaria
cd vidracaria

# Copiar arquivos de ambiente de exemplo
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### 2. Subir os Serviços de Infraestrutura (PostgreSQL, Redis, MinIO)
```bash
docker compose up -d postgres redis minio
```

### 3. Configurar e Iniciar o Backend
```bash
cd backend
npm install

# Rodar migrations e seeds no banco de dados de desenvolvimento
npm run migrate:dev
npm run seed:dev

# Iniciar servidor backend em modo desenvolvimento (Porta 3000)
npm run dev
```

### 4. Configurar e Iniciar o Frontend
Em outro terminal:
```bash
cd frontend
npm install

# Iniciar frontend em modo desenvolvimento (Porta 5173)
npm run dev
```

Acesse o sistema no seu navegador em: `http://localhost:5173`

---

## 🐳 Deploy em Produção (Docker)

Produção usa o `docker-compose.yml`. O backend se conecta ao banco com um usuário **sem superusuário** (`APP_DB_USER`), que só lê e grava dados. O superusuário (`DB_USER`) fica só com o dono do sistema, para migrations e manutenção.

### Primeira vez
```bash
cp .env.example .env          # preencha DB_PASSWORD, JWT_SECRET, JWT_REFRESH_SECRET...
docker compose build
docker compose up -d postgres
docker compose --profile tools run --rm migrate   # migrations com o superusuário
bash scripts/db-criar-usuario-app.sh              # cria o usuário do app e grava no .env
docker compose up -d
```

### Atualizar
```bash
git pull origin main
docker compose build
docker compose --profile tools run --rm migrate   # aplica migrations novas, se houver
docker compose up -d
```

### Começar limpo (apagar dados de teste)
Apaga clientes, orçamentos, OS, agenda, pagamentos, usuários, auditoria e arquivos enviados. Mantém a tabela de preços, os modelos de produto, os exemplos de orçamento e os parâmetros. Antes de apagar, o script mostra quantos registros tem cada tabela, faz um backup completo em `backups-manuais/` e pede para digitar `APAGAR`. No fim, cria um usuário ADMIN com o e-mail e a senha que você digitar.
```bash
bash scripts/limpar-dados-teste.sh
docker compose restart backend
```

### Trava do banco por empresa
Desde a etapa 3b, cada tabela com `company_id` tem uma política do Postgres (RLS). O usuário do app (`vidracaria_app`) só vê e só grava linhas da empresa que está no contexto; sem empresa, não vê nada. As migrations e os scripts de manutenção rodam com o superusuário, que passa por cima da trava.

Para conferir a trava numa cópia do banco de produção, antes de uma migração:
```bash
bash scripts/db-testar-trava-na-copia.sh <arquivo.dump>
```
O script restaura o backup num banco separado, roda as migrations nele, compara o que o app vê com o total de cada tabela e apaga a cópia no fim.

### Arquivos por empresa
Desde a etapa 4, todo arquivo enviado fica em `uploads/companies/<id da empresa>/...` e só abre pela rota `/api/arquivos/...`, com login, para a empresa dona dele. Para qualquer outra pessoa a resposta é 404. O `/uploads` público saiu. O frontend busca imagens e anexos com o token. O certificado fiscal fica em `privado/companies/<id>/certificados/`, fora de qualquer rota.

Os arquivos de antes da etapa 4 (`/uploads/<nome>`) vão para a pasta da empresa com um script. Sem `--aplicar` ele só conta. Com `--aplicar` ele copia, troca o endereço no banco e só depois apaga o original. Rodar de novo não move nada. Arquivo que não existe é contado e a linha fica como está.
```bash
docker compose exec backend node dist/database/scripts/moverArquivosParaEmpresa.js
docker compose exec backend node dist/database/scripts/moverArquivosParaEmpresa.js --aplicar
```

### Pedido de exclusão de dados (LGPD)
Cada vidraçaria tem um link público: `<endereço do sistema>/privacidade/<id da empresa>`. O link aparece em **Dados da Empresa & Pix**, com um botão para copiar. Quem abre vê o nome da vidraçaria e um formulário (nome, telefone ou e-mail, mensagem). O pedido entra só nessa empresa, sem cliente ligado. No **Painel LGPD**, o ADMIN liga o pedido a um cliente e depois processa a exclusão. O sistema não procura a pessoa em outras vidraçarias. O formulário aceita 5 pedidos por IP a cada hora.

### Executar Backup de Banco e Arquivos
O backup do banco é o serviço `db-backup` (roda com o superusuário):
```bash
docker compose --profile backup run --rm db-backup
```
O backup é só esse serviço: o app não faz mais backup (etapa 5). Com a trava do banco, o usuário do app não consegue ler tudo, então um backup feito por ele sairia incompleto. Na VPS o `db-backup` roda todo dia às 02:00 pelo `crontab` do servidor. Cada execução grava `vidracaria_<data>.dump` no volume `backups` e apaga os dumps com mais de 14 dias. Se o `pg_dump` falhar, o serviço termina com erro e não apaga nada.

Para ver os dumps guardados (o nome do volume aparece em `docker volume ls`; com o projeto `vidracaria`, ele é `vidracaria_backups`):
```bash
docker run --rm -v vidracaria_backups:/b alpine ls -la /b
```

A saúde detalhada do sistema fica no painel da plataforma (abaixo). O `GET /health` simples continua aberto, para o monitor e o balanceador.

### Painel da plataforma
O painel é do dono do sistema, separado das vidraçarias. Fica em `<endereço do sistema>/plataforma/login`, com login e token próprios: o token do painel não abre as telas de uma vidraçaria, e o login de uma vidraçaria não abre o painel. O token dura 2 horas e fica só na aba: fechar a aba sai do painel.

Não há tela para criar o admin do painel. Ele é criado por um script, na VPS:
```bash
docker compose --profile tools run --rm migrate node dist/database/scripts/criarAdminDaPlataforma.js --email <e-mail> --nome "<nome>"
```
O script mostra a senha uma vez só; guarde a senha nessa hora. Rodar de novo com o mesmo e-mail troca a senha.

No painel:
- **Vidraçarias:** nome, CNPJ, situação, número de usuários, orçamentos e OS, e o último acesso.
- **Cadastrar vidraçaria:** nome, CNPJ (opcional), nome e e-mail do dono. O sistema cria a vidraçaria com uma cópia da tabela inicial de preços (vidros, acessórios, mão de obra, modelos de produto, exemplos de orçamento e parâmetros) e o usuário ADMIN do dono. A senha temporária do dono aparece uma vez só, na tela do cadastro. No primeiro login, o dono é obrigado a trocar essa senha antes de usar o sistema.
- **Bloquear e desbloquear:** o bloqueio pede um motivo. A vidraçaria bloqueada não entra, e quem já está logado recebe "Acesso suspenso. Fale com o suporte." na próxima ação. Os dados continuam guardados. A empresa modelo da plataforma não aparece na lista e não pode ser bloqueada.
- **Saúde do sistema:** banco, Redis, arquivos e cache, e as métricas dos últimos 5 minutos. A taxa de erros conta só as falhas do servidor (5xx). Sem S3, o card de arquivos diz "Arquivos no servidor (sem S3)", sem alarme.
- **Entrar para suporte:** abre o sistema da vidraçaria numa aba nova, como o usuário oculto "Suporte da plataforma". Esse usuário não aparece na lista de usuários nem nas contagens, e não entra pelo login normal.
  - O acesso dura 1 hora e não renova. No topo da tela aparece a faixa "Suporte da plataforma acessando", com a hora em que o acesso vence.
  - Cada acesso fica registrado (admin, início, fim e IP). Os usuários da vidraçaria veem os acessos dos últimos 30 dias no painel inicial.
  - Toda gravação feita no suporte vai para a auditoria com a marca "Suporte".
  - "Sair do suporte" encerra o acesso na hora.
  - Vidraçaria bloqueada não deixa entrar.
  - Use o painel numa janela anônima. A sessão de suporte usa o mesmo armazenamento do login das vidraçarias naquele navegador, e tomaria o lugar de uma sessão normal aberta nele.

---

## 🧪 Guia Completo de Testes

O projeto possui **4 níveis de testes automatizados**, cobrindo desde unidades de código no backend e frontend até fluxos de ponta a ponta (E2E) e testes de estresse.

```
                   ┌────────────────────────────────────────┐
                   │    4. Testes de Carga (Artillery)      │
                   ├────────────────────────────────────────┤
                   │  3. E2E / Functional Checklist (Node)  │
                   ├────────────────────────────────────────┤
                   │ 2. Frontend Unit & Store Tests (Vitest)│
                   ├────────────────────────────────────────┤
                   │ 1. Backend Unit & Service Tests (Jest) │
                   └────────────────────────────────────────┘
```

---

### 1. Testes Unitários e de Integração no Backend (Jest)

Localizados em `backend/src/modules/**/__tests__/`, `backend/src/shared/__tests__/` e `backend/src/__tests__/integration/` (**115 suítes e 906 testes** unitários e de integração, rodados no [CI](.github/workflows/ci.yml) com Postgres e Redis).

Os testes de integração precisam de um Postgres e um Redis. Exemplo de variáveis:
`DATABASE_URL` e `TEST_DATABASE_URL` apontando para um banco de teste, `REDIS_URL` e `JWT_SECRET`
(qualquer valor). Depois rode `npm run test:setup` (migrations + seeds) e `npm test`.

#### Rodar todos os testes do backend:
```bash
cd backend
npm test
```

#### Rodar testes gerando relatório de cobertura (Coverage):
```bash
cd backend
npm run test:coverage
```

#### Preparar banco de dados isolado para testes:
```bash
cd backend
npm run test:setup
```

#### Executar suítes de testes específicas:

- **Parser NLP e Calculadora de M² (Regras de Arredondamento):**
  ```bash
  cd backend
  npx jest tests/parser-calculator.test.ts
  ```

- **Módulo Financeiro (Recebíveis e Pagamentos):**
  ```bash
  cd backend
  npx jest src/modules/finance/__tests__/finance.service.test.ts
  ```

- **Visitas Técnicas e Medições Real vs. Projetado:**
  ```bash
  cd backend
  npx jest src/modules/visits/__tests__/visits.service.test.ts
  ```

- **Instalações e Baixas PWA (Fotos e Assinatura):**
  ```bash
  cd backend
  npx jest src/modules/installs/__tests__/installs.service.test.ts
  ```

- **LGPD e Consentimentos:**
  ```bash
  cd backend
  npx jest src/modules/gdpr/__tests__/gdpr.service.test.ts
  ```

- **Membros da Equipe & Usuários:**
  ```bash
  cd backend
  npx jest src/modules/users/__tests__/users.service.test.ts
  npx jest src/modules/team/__tests__/team.service.test.ts
  ```

- **Agenda & Eventos:**
  ```bash
  cd backend
  npx jest src/modules/schedule/__tests__/schedule.service.test.ts
  ```

- **Painel da plataforma, suporte e troca da senha temporária:**
  ```bash
  cd backend
  npx jest --runInBand src/modules/plataforma src/modules/auth
  ```

- **Health Check & Diagnósticos:**
  ```bash
  cd backend
  npx jest src/modules/health/__tests__/health.service.test.ts
  ```

- **Sugestão de Preços por IA e Preços de Referência:**
  ```bash
  cd backend
  npx jest src/shared/__tests__/ai.service.test.ts
  npx jest src/shared/__tests__/marketPrices.test.ts
  ```

- **Fluxo Completo de Orçamento com IA (integração):**
  ```bash
  cd backend
  npx jest src/__tests__/integration/budgetFlow.test.ts
  ```

---

### 2. Testes de Unidade no Frontend (Vitest)

Localizados em `frontend/src/**/__tests__/`. Hoje há **16 arquivos com 73 testes**: `budgetStore`, a landing page (botão de demonstração, capítulos, versão sem 3D, vidro parado se o 3D falhar), a recarga da página depois de um deploy, a checagem de que o site público não tem mais a marca da KM, o reconhecimento da resposta de empresa bloqueada, a imagem e o anexo que abrem com login, a página pública do pedido de exclusão de dados, a troca da senha temporária, o painel da plataforma (login, lista, cadastro, bloqueio, saúde e "Entrar para suporte") e a sessão de suporte (faixa, aviso dos acessos, marca na auditoria e o 401 que volta para o painel sem renovar).
A cobertura do front-end ainda é pequena.

#### Rodar testes do frontend:
```bash
cd frontend
npm test
```

#### Rodar com relatório de cobertura (Coverage):
```bash
cd frontend
npm run test:coverage
```

#### Rodar suíte do gerenciador de estado do orçamento (`budgetStore`):
```bash
cd frontend
npx vitest run src/stores/__tests__/budgetStore.test.ts
```

---

### 3. Checklist Funcional End-to-End (`run_checklist.js`)

O projeto inclui um script automatizado (`run_checklist.js`) na raiz que executa **20 validações funcionais completas** encadeadas diretamente contra os endpoints da API HTTP.

#### Como executar a suíte E2E:
1. Certifique-se de que a aplicação está em execução (via Docker `docker compose up` ou localmente).
2. Na raiz do repositório, execute:
```bash
node run_checklist.js
# outra porta: BASE_URL=http://localhost:3000 FRONTEND_URL=http://localhost:5173 node run_checklist.js
```
O padrão é API em `http://localhost:3333` e frontend em `http://localhost:80` (Docker).

Também há um spec do Playwright em `e2e-tests/` (40 testes de API e de tela). Ele espera frontend e `/api` na mesma origem, em `http://localhost:3001`, com o banco populado pelos seeds:
```bash
npx playwright install --only-shell chromium
npx playwright test
```
Um dos testes abre 22 telas internas logado e falha se aparecer erro de JavaScript, resposta 5xx da API ou a tela 404.

#### Etapas validadas pelo script (`20/20`):

1. **Login de Usuário (`POST /api/auth/login`):** Autentica admin e extrai JWT Token.
2. **Criação de Cliente Rápido (`POST /api/clients`):** Cadastra novo cliente com validação LGPD.
3. **Assistente de Orçamento NLP (`POST /api/budgets/parse`):** Converte texto livre ("Box 4 folhas 200x200...") em orçamento estruturado.
4. **Validação de Acessórios Obrigatórios:** Garante inclusão automática de roldanas, perfis e fechaduras.
5. **Geração de PDF do Orçamento (`GET /api/budgets/:id/pdf`):** Valida a emissão do documento PDF do orçamento.
6. **Agendamento de Visita Técnica (`POST /api/visits/schedule`):** Cria agendamento na agenda visual.
7. **Registro de Medição Real (`POST /api/visits/:id/measure`):** Registra alterações de dimensão colhidas pelo técnico no local.
8. **Alerta de Recálculo:** Se a medição real muda a área em mais de 5%, o orçamento recebe um alerta de "Recálculo necessário" nas observações. O sistema não recalcula sozinho: o vendedor revisa o orçamento.
9. **Aprovação do Orçamento & Geração de OS (`POST /api/budgets/:id/approve`):** Converte orçamento em Ordem de Serviço imutável.
10. **Exibição no Kanban (`GET /api/orders/kanban`):** Verifica inserção da OS na coluna de produção.
11. **Geração de Lista de Compras (`POST /api/orders/:id/purchase-list`):** Consolida vidros, alumínios e ferragens.
12. **Margem de Perda de 10%:** Confirma inclusão da margem de perda padrão nos insumos da lista de compras.
13. **Movimentação Kanban (`PUT /api/orders/:id/status`):** Avança status da OS para "Pronto para Instalação".
14. **Agendamento de Instalação (`POST /api/schedule`):** Aloca equipe técnica de instaladores na agenda.
15. **Baixa de Instalação PWA (`POST /api/installs/:orderId/complete`):** Envia observações, fotos da obra concluída e assinatura touch do cliente.
16. **Verificação de Contas a Receber (`GET /api/finance/receivable`):** Consulta lançamentos no painel financeiro.
17. **Registro de Pagamento & Baixa da OS (`POST /api/finance/payments`):** Dá quitação ao saldo e finaliza a OS.
18. **Indicadores do Dashboard (`GET /api/dashboard/summary?period=30d`):** Garante resposta 200 OK sem erros em KPIs.
19. **Listagem de Usuários (`GET /api/users`):** Valida controle de acessos no módulo de usuários.
20. **Integridade da Aplicação Frontend (`GET http://localhost:80`):** Confirma disponibilização correta do HTML/Bundle do frontend.

---

### 4. Testes de Carga e Estresse (Artillery)

Localizados no diretório `tests/load/`.

#### Teste Rápido de Rampa (Mini Load Test):
Simula subida progressiva de 10 a 50 usuários virtuais simultâneos em 10 segundos:
```bash
npx artillery run tests/load/mini-load-test.yml
```

#### Teste de Carga Sustentado (5 Minutos):
Simula 5 minutos de tráfego intenso com criação de orçamentos, consultas ao Kanban e atualização de dashboards:
```bash
npx artillery run tests/load/load-test.yml
```

#### Gerar Relatório HTML de Desempenho:
```bash
# Executar salvando o relatório JSON
npx artillery run --output tests/load/report.json tests/load/load-test.yml

# Gerar arquivo HTML visual
npx artillery report tests/load/report.json
```

---

## 🔒 Variáveis de Ambiente

O projeto gerencia configurações por meio do `dotenv-flow` (`.env.development`, `.env.staging`, `.env.production`).

| Variável | Descrição | Valor Padrão / Exemplo |
|----------|-----------|------------------------|
| `NODE_ENV` | Ambiente de execução | `development` / `production` |
| `PORT` | Porta do servidor HTTP backend | `3000` |
| `DATABASE_URL` | Conexão PostgreSQL | `postgres://vidracaria:vidracaria123@localhost:5432/vidracaria` |
| `JWT_SECRET` | Chave secreta do Access Token (mín. 32 chars em prod) | `sua-chave-super-secreta-de-producao-32chars` |
| `JWT_REFRESH_SECRET` | Chave secreta do Refresh Token | `sua-chave-refresh-secreta` |
| `CORS_ORIGIN` | Domínios permitidos no CORS | `http://localhost:5173` |
| `REDIS_URL` | Conexão Redis (Cache e Filas) | `redis://localhost:6379` |
| `APP_DB_USER` / `APP_DB_PASSWORD` | Usuário do banco que o backend usa (sem superusuário). Criados por `scripts/db-criar-usuario-app.sh` | `vidracaria_app` |
| `TRUST_PROXY` | Proxies confiáveis para achar o IP real do cliente | vazio = só rede local/privada |
| `RATE_LIMIT_LOGIN_MAX` | Tentativas **erradas** de login por IP a cada 30 min | `5` |
| `RATE_LIMIT_API_MAX` | Requisições por IP a cada 15 min | `1000` |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Chaves das notificações push. Gere com `npx web-push generate-vapid-keys` | sem chaves, o push fica desligado em produção |
| `AI_PROVIDER` | Provedor de IA para sugestão de preços | `openrouter` (vazio/outro desativa a sugestão via IA) |
| `OPENROUTER_API_KEY` | Chave da API OpenRouter para sugestão de preços por IA | Opcional (sem chave, itens sem preço cadastrado ficam para preenchimento manual) |
| `OPENROUTER_MODEL` | Modelo OpenRouter usado nas sugestões de preço | `openai/gpt-4o-mini` |
| `S3_ENDPOINT` / `S3_ACCESS_KEY` / `S3_SECRET_KEY` | Credenciais do Storage MinIO/S3 | Opcional (se usar cloud storage) |

---

## 🔑 Credenciais Padrão (Ambiente Local)

| Campo | Valor |
|-------|-------|
| **URL do Frontend** | `http://localhost:5173` (Dev) ou `http://localhost:80` (Docker) |
| **URL do Backend API** | `http://localhost:3000` (Dev) ou `http://localhost:3333` (Docker) |
| **Email Admin** | `admin@vidracaria.com` |
| **Senha Admin** | `admin123` |

> ⚠️ **Aviso de Segurança:** Altere a senha do administrador logo no primeiro acesso em ambiente de produção.

---

## 📐 Regras de Negócio Críticas (Anti-Requisitos)

O sistema foi construído respeitando as regras invioláveis de negócio da vidraçaria:

| Código | Regra de Negócio | Status |
|--------|------------------|--------|
| **ANTI-001** | Nunca estimar ou inventar preço de item não cadastrado | ✅ Garantido |
| **ANTI-002** | Todo acessório obrigatório do template deve compor o orçamento | ✅ Garantido |
| **ANTI-003** | Cálculo de M² arredonda para CIMA (lados no múltiplo de 0,5 cm, configurável — REG-002) | ✅ Garantido |
| **ANTI-004** | Orçamento aprovado que gerou OS torna-se imutável | ✅ Garantido |
| **ANTI-005** | Itens de orçamento só podem ser alterados enquanto o orçamento estiver em elaboração | ✅ Garantido |
| **ANTI-007** | A lista de compras de materiais adiciona automaticamente 10% de margem de perda | ✅ Garantido |
| **ANTI-008** | Proibido agendar/realizar instalação sem insumos comprados | ✅ Garantido |
| **ANTI-010** | Exigência de no mínimo 1 foto anexada para finalizar a instalação no PWA | ✅ Garantido |
| **ANTI-011** | Assinatura digital touch do cliente obrigatória na baixa da OS | ✅ Garantido |
| **ANTI-012** | Cobranças não são enviadas sem confirmação manual | ✅ Garantido |
| **ANTI-017** | Senhas nunca são armazenadas em plain text ou localStorage | ✅ Garantido |

---

## 📂 Estrutura do Projeto

```
vidracaria-app/
├── README.md                      # Documentação completa do projeto
├── ROADMAP.md                     # Planejamento de funcionalidades futuras (v2.0)
├── docker-compose.yml             # Infraestrutura local (Postgres, Redis, MinIO)
├── docker-compose.prod.yml        # Deploy em produção com PM2 Cluster
├── run_checklist.js               # Script E2E de validação com 20 testes funcionais
├── backend/                       # API REST Node.js + Express + TypeScript
│   ├── src/
│   │   ├── modules/               # Módulos do sistema (budgets, clients, orders, etc.)
│   │   ├── shared/                # Serviços compartilhados (IA de preços, preços de referência)
│   │   ├── database/              # Migrations, Seeds e Knexfile
│   │   ├── middleware/            # Auth, Rate Limit, Error Handler
│   │   └── utils/                 # Helpers, Calculadoras, Loggers
│   ├── tests/                     # Testes de integração Jest (Parser, Calculadora)
│   └── scripts/                   # Cópia das fontes no build
├── frontend/                      # Aplicação Web React + Vite + TypeScript
│   ├── src/
│   │   ├── components/            # UI Components (Kanban, Layout, Modais)
│   │   ├── pages/                 # Telas do sistema (Dashboard, Orçamentos, etc.)
│   │   ├── stores/                # Estados globais Zustand
│   │   └── services/              # Integração com a API Axios
│   └── public/                    # Manifest PWA, ícones e assets
├── tests/                         # Suítes de testes globais
│   └── load/                      # Cenários de testes de carga (Artillery)
└── docs/                          # Guias de uso, manuais e diagrama de rotas API
```

---

## 📜 Licença

Ainda não há arquivo de licença neste repositório.
