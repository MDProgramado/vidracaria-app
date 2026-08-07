4.2 Script SQL de Criação (Migration Principal) 

sql 

-- ============================================ 

-- MIGRATION: 001_create_initial_tables.sql 

-- ============================================ 

-- ENUMs 

CREATE TYPE client_type AS ENUM ('PF', 'PJ'); 

CREATE TYPE budget_status AS ENUM ( 

    'EM_ELABORACAO', 'ENVIADO_AGUARDANDO_APROVACAO', 'RECUSADO', 

    'EXPIRADO', 'INCOMPLETO', 'AGUARDANDO_MEDICAO', 

    'MEDICAO_REALIZADA', 'APROVADO_OS_GERADA' 

 
 
 
); 

CREATE TYPE order_status AS ENUM ( 

    'AGUARDANDO_COMPRA', 'MATERIAIS_COMPRADOS', 'EM_CORTE_MONTAGEM', 

    'PRONTO_PARA_INSTALACAO', 'EM_INSTALACAO', 

    'CONCLUIDO_AGUARDANDO_PAGAMENTO', 'FINALIZADO' 

); 

CREATE TYPE budget_item_type AS ENUM ('VIDRO', 'ACESSORIO', 'MAO_DE_OBRA'); 

CREATE TYPE payment_method AS ENUM ('PIX', 'DINHEIRO', 'TRANSFERENCIA', 

'CARTAO_DEBITO', 'CARTAO_CREDITO', 'BOLETO'); 

CREATE TYPE schedule_event_type AS ENUM ('VISIT', 'INSTALL'); 

CREATE TYPE charge_type AS ENUM ('POR_M2', 'POR_UNIDADE', 'VALOR_FIXO', 

'POR_METRO_LINEAR'); 

CREATE TYPE quantity_calc_type AS ENUM ('FIXO', 'METRO_LINEAR', 

'METRO_QUADRADO', 'POR_FOLHA'); 

CREATE TYPE team_role AS ENUM ('VIDRACEIRO', 'INSTALADOR', 'MEDIDOR', 

'AUXILIAR', 'ADMINISTRATIVO'); 

CREATE TYPE user_role AS ENUM ('ADMIN', 'USER'); 

-- ============================================ 

-- USERS 

-- ============================================ 

CREATE TABLE users ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    name VARCHAR(255) NOT NULL, 

    email VARCHAR(255) UNIQUE NOT NULL, 

    password_hash VARCHAR(255) NOT NULL, 

    role user_role NOT NULL DEFAULT 'USER', 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), 

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

-- ============================================ 

-- CLIENTS 

-- ============================================ 

CREATE TABLE clients ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    name VARCHAR(255) NOT NULL, 

    phone VARCHAR(20) NOT NULL, 

    type client_type NOT NULL DEFAULT 'PF', 

    cpf_cnpj VARCHAR(18), 

    email VARCHAR(255), 

    billing_cep VARCHAR(9), 

    billing_street VARCHAR(255), 

    billing_number VARCHAR(20), 

    billing_complement VARCHAR(100), 

    billing_neighborhood VARCHAR(100), 

 
 
    billing_city VARCHAR(100), 

    billing_state VARCHAR(2), 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), 

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

CREATE UNIQUE INDEX idx_clients_phone ON clients(phone); 

-- ============================================ 

-- CLIENT WORKSITES (Obras para PJ) 

-- ============================================ 

CREATE TABLE client_worksites ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE, 

    nickname VARCHAR(255) NOT NULL, 

    cep VARCHAR(9), 

    street VARCHAR(255), 

    number VARCHAR(20), 

    complement VARCHAR(100), 

    neighborhood VARCHAR(100), 

    city VARCHAR(100), 

    state VARCHAR(2), 

    contact_name VARCHAR(255), 

    contact_phone VARCHAR(20), 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

-- ============================================ 

-- CONTACTS (Arquitetos, Engenheiros vinculados) 

-- ============================================ 

CREATE TABLE contacts ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE, 

    name VARCHAR(255) NOT NULL, 

    role VARCHAR(100), 

    phone VARCHAR(20), 

    email VARCHAR(255), 

    is_decision_maker BOOLEAN NOT NULL DEFAULT FALSE, 

    is_technical BOOLEAN NOT NULL DEFAULT FALSE, 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

-- ============================================ 

-- ATTACHMENTS 

-- ============================================ 

CREATE TABLE attachments ( 

 
 
 
 
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    client_id UUID REFERENCES clients(id) ON DELETE SET NULL, 

    budget_id UUID, -- FK adicionada depois 

    file_url VARCHAR(500) NOT NULL, 

    file_type VARCHAR(50) NOT NULL, 

    tag VARCHAR(50), 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

-- ============================================ 

-- TEAM MEMBERS 

-- ============================================ 

CREATE TABLE team_members ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    name VARCHAR(255) NOT NULL, 

    phone VARCHAR(20), 

    role team_role NOT NULL DEFAULT 'INSTALADOR', 

    color VARCHAR(7) NOT NULL DEFAULT '#3B82F6', 

    is_active BOOLEAN NOT NULL DEFAULT TRUE, 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

-- ============================================ 

-- CONFIG: GLASS PRICES 

-- ============================================ 

CREATE TABLE glass_prices ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    name VARCHAR(255) NOT NULL, 

    category VARCHAR(50) NOT NULL, 

    thickness_mm INTEGER NOT NULL, 

    cost_price DECIMAL(10,2) NOT NULL, 

    sell_price DECIMAL(10,2) NOT NULL, 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), 

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

-- ============================================ 

-- CONFIG: ACCESSORIES 

-- ============================================ 

CREATE TABLE accessories ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    name VARCHAR(255) NOT NULL, 

    category VARCHAR(50) NOT NULL, 

    unit VARCHAR(20) NOT NULL DEFAULT 'un', 

    cost_price DECIMAL(10,2) NOT NULL, 

    sell_price DECIMAL(10,2) NOT NULL, 

 
 
 
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), 

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

-- ============================================ 

-- CONFIG: LABOR PRICES 

-- ============================================ 

CREATE TABLE labor_prices ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    name VARCHAR(255) NOT NULL, 

    charge_type charge_type NOT NULL DEFAULT 'POR_M2', 

    base_price DECIMAL(10,2) NOT NULL, 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), 

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

-- ============================================ 

-- CONFIG: PRODUCT TEMPLATES 

-- ============================================ 

CREATE TABLE product_templates ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    name VARCHAR(255) NOT NULL, 

    category VARCHAR(50) NOT NULL, 

    default_glass_id UUID REFERENCES glass_prices(id) ON DELETE SET NULL, 

    glass_editable BOOLEAN NOT NULL DEFAULT TRUE, 

    is_active BOOLEAN NOT NULL DEFAULT TRUE, 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), 

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

CREATE TABLE template_items ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    template_id UUID NOT NULL REFERENCES product_templates(id) ON DELETE 

CASCADE, 

    item_type budget_item_type NOT NULL, 

    product_id UUID, -- FK para glass_prices, accessories ou labor_prices 

    quantity_type quantity_calc_type NOT NULL DEFAULT 'FIXO', 

    quantity_value DECIMAL(10,2) NOT NULL DEFAULT 1, 

    is_required BOOLEAN NOT NULL DEFAULT TRUE, 

    sort_order INTEGER NOT NULL DEFAULT 0 

); 

-- ============================================ 

-- BUDGETS 

-- ============================================ 

CREATE TABLE budgets ( 

 
 
 
 
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    client_id UUID NOT NULL REFERENCES clients(id), 

    worksite_id UUID REFERENCES client_worksites(id), 

    number INTEGER NOT NULL, 

    status budget_status NOT NULL DEFAULT 'EM_ELABORACAO', 

    validity_days INTEGER NOT NULL DEFAULT 7, 

    payment_condition VARCHAR(100) NOT NULL DEFAULT '50/50', 

    discount_type VARCHAR(10), -- 'PERCENT' ou 'FIXED' 

    discount_value DECIMAL(10,2), 

    subtotal DECIMAL(10,2) NOT NULL DEFAULT 0, 

    total DECIMAL(10,2) NOT NULL DEFAULT 0, 

    obs TEXT, 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), 

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

CREATE SEQUENCE budget_number_seq START 1; 

-- ============================================ 

-- BUDGET ITEMS 

-- ============================================ 

CREATE TABLE budget_items ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    budget_id UUID NOT NULL REFERENCES budgets(id) ON DELETE CASCADE, 

    item_type budget_item_type NOT NULL, 

    product_id UUID, 

    description VARCHAR(500) NOT NULL, 

    quantity DECIMAL(10,2) NOT NULL, 

    unit VARCHAR(20) NOT NULL, 

    unit_price DECIMAL(10,2) NOT NULL, 

    total_price DECIMAL(10,2) NOT NULL, 

    is_custom BOOLEAN NOT NULL DEFAULT FALSE, 

    sort_order INTEGER NOT NULL DEFAULT 0 

); 

-- ============================================ 

-- MEASUREMENTS 

-- ============================================ 

CREATE TABLE measurements ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    budget_id UUID NOT NULL REFERENCES budgets(id) ON DELETE CASCADE, 

    measurer_id UUID REFERENCES team_members(id), 

    original_width DECIMAL(8,2), 

    original_height DECIMAL(8,2), 

    real_width DECIMAL(8,2), 

    real_height DECIMAL(8,2), 

 
 
 
    variance_pct DECIMAL(5,2), 

    obs TEXT, 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

CREATE TABLE measurement_photos ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    measurement_id UUID NOT NULL REFERENCES measurements(id) ON DELETE 

CASCADE, 

    photo_url VARCHAR(500) NOT NULL, 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

-- ============================================ 

-- WORK ORDERS (OS) 

-- ============================================ 

CREATE TABLE work_orders ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    budget_id UUID NOT NULL REFERENCES budgets(id), 

    number INTEGER NOT NULL, 

    status order_status NOT NULL DEFAULT 'AGUARDANDO_COMPRA', 

    scheduled_for DATE, 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), 

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

CREATE SEQUENCE order_number_seq START 1; 

CREATE TABLE order_events ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    order_id UUID NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE, 

    status_from order_status, 

    status_to order_status NOT NULL, 

    user_id UUID REFERENCES users(id), 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

-- ============================================ 

-- PURCHASE LISTS 

-- ============================================ 

CREATE TABLE purchase_lists ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    order_id UUID NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE, 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), 

    sent_at TIMESTAMPTZ, 

    purchased_at TIMESTAMPTZ 

 
 
 
 
 
); 

CREATE TABLE purchase_items ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    list_id UUID NOT NULL REFERENCES purchase_lists(id) ON DELETE CASCADE, 

    product_type VARCHAR(50) NOT NULL, 

    product_name VARCHAR(255) NOT NULL, 

    quantity DECIMAL(10,2) NOT NULL, 

    unit VARCHAR(20) NOT NULL, 

    is_glass BOOLEAN NOT NULL DEFAULT FALSE, 

    glass_thickness INTEGER, 

    glass_category VARCHAR(50) 

); 

-- ============================================ 

-- SCHEDULE EVENTS 

-- ============================================ 

CREATE TABLE schedule_events ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    order_id UUID REFERENCES work_orders(id), 

    budget_id UUID REFERENCES budgets(id), 

    event_type schedule_event_type NOT NULL, 

    start_time TIMESTAMPTZ NOT NULL, 

    end_time TIMESTAMPTZ NOT NULL, 

    team_member_ids UUID[] NOT NULL DEFAULT '{}', 

    address VARCHAR(500), 

    obs TEXT, 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), 

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

-- ============================================ 

-- INSTALL COMPLETION 

-- ============================================ 

CREATE TABLE install_photos ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    order_id UUID NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE, 

    photo_url VARCHAR(500) NOT NULL, 

    taken_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), 

    location_lat DECIMAL(10,7), 

    location_lng DECIMAL(10,7) 

); 

CREATE TABLE install_signatures ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

 
 
 
 
    order_id UUID NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE 

UNIQUE, 

    signature_image TEXT, 

    signed_by_name VARCHAR(255), 

    signed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), 

    refused BOOLEAN NOT NULL DEFAULT FALSE, 

    refusal_reason TEXT 

); 

-- ============================================ 

-- PAYMENTS 

-- ============================================ 

CREATE TABLE payments ( 

    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), 

    order_id UUID REFERENCES work_orders(id), 

    budget_id UUID REFERENCES budgets(id), 

    amount DECIMAL(10,2) NOT NULL, 

    payment_type VARCHAR(20) NOT NULL, -- 'ENTRADA' ou 'SALDO' ou 'A_VISTA' 

    method payment_method NOT NULL, 

    paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), 

    receipt_url VARCHAR(500), 

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW() 

); 

-- ============================================ 

-- ÍNDICES 

-- ============================================ 

CREATE INDEX idx_clients_phone ON clients(phone); 

CREATE INDEX idx_budgets_client ON budgets(client_id); 

CREATE INDEX idx_budgets_status ON budgets(status); 

CREATE INDEX idx_budgets_number ON budgets(number); 

CREATE INDEX idx_work_orders_budget ON work_orders(budget_id); 

CREATE INDEX idx_work_orders_status ON work_orders(status); 

CREATE INDEX idx_work_orders_number ON work_orders(number); 

CREATE INDEX idx_schedule_events_time ON schedule_events(start_time, 

end_time); 

CREATE INDEX idx_schedule_events_team ON schedule_events USING 

GIN(team_member_ids); 

CREATE INDEX idx_payments_order ON payments(order_id); 

CREATE INDEX idx_payments_budget ON payments(budget_id); 

CREATE INDEX idx_attachments_client ON attachments(client_id); 

CREATE INDEX idx_attachments_budget ON attachments(budget_id); 

CREATE INDEX idx_template_items_template ON template_items(template_id); 

 
 
 
5. DEFINIÇÃO COMPLETA DE API ENDPOINTS 

5.1 Convenções 

●  Base URL: /api/v1 
●  Autenticação: Bearer Token (JWT) no header Authorization 
●  Formato: JSON (exceto uploads: multipart/form-data) 
●  Paginação: Query params page e limit (default: page=1&limit=20). Resposta 

inclui total, page, limit, totalPages. 

5.2 Endpoints por Módulo 

5.2.1 Auth 

Método 

Rota 

Descrição 

Auth 

POST 

/auth/login 

Login com email e 

Não 

senha. Retorna 

accessToken, 

refreshToken, user. 

POST 

/auth/refre

Renova access token 

Não (refresh token no 

sh 

usando refresh token. 

body) 

GET 

/auth/me 

Retorna dados do 

Sim 

usuário logado. 

POST 

/auth/logou

Invalida refresh token. 

Sim 

t 

POST /auth/login 

json 

// Request 

{ 

  "email": "vidraceiro@email.com", 

  "password": "senha123" 

} 

// Response 200 

{ 

  "accessToken": "eyJhbGciOiJIUzI1NiIs...", 

  "refreshToken": "dGhpcyBpcyBhIHJlZnJl...", 

  "user": { 

    "id": "uuid", 

    "name": "João Silva", 

    "email": "vidraceiro@email.com", 

    "role": "ADMIN" 

  } 

} 

5.2.2 Clients 

Método 

Rota 

Descrição 

Auth 

GET 

/clients 

Listar clientes (com 

Sim 

busca, paginação) 

GET 

/clients/:id 

Detalhes do cliente 

Sim 

POST 

/clients 

Criar cliente 

PUT 

/clients/:id 

Atualizar cliente 

Sim 

Sim 

DELETE 

/clients/:id 

Soft delete (desativar) 

Sim 

GET 

/clients/:id/worksit

Listar obras do cliente 

Sim 

es 

PJ 

 
POST 

/clients/:id/worksit

Adicionar obra 

Sim 

es 

PUT 

/clients/:id/worksit

Atualizar obra 

Sim 

es/:wid 

DELETE 

/clients/:id/worksit

Remover obra 

Sim 

es/:wid 

GET 

/clients/:id/contact

Listar contatos 

Sim 

s 

vinculados 

POST 

/clients/:id/contact

Adicionar contato 

Sim 

s 

PUT 

/clients/:id/contact

Atualizar contato 

Sim 

s/:cid 

DELETE 

/clients/:id/contact

Remover contato 

Sim 

s/:cid 

GET 

/clients/:id/attachm

Listar anexos 

Sim 

ents 

POST 

/clients/:id/attachm

Upload de anexo 

Sim 

ents 

5.2.3 Budgets (Orçamentos) 

Método 

Rota 

Descrição 

Auth 

GET 

/budgets 

Listar orçamentos 

Sim 

(ﬁltros, paginação) 

GET 

/budgets/:id 

Detalhes completos do 

Sim 

orçamento 

POST 

/budgets/parse 

Assistente: enviar 

Sim 

texto, receber 

orçamento calculado 

POST 

/budgets 

Criar orçamento 

Sim 

manualmente 

PUT 

/budgets/:id 

Atualizar orçamento 

Sim 

(edição manual) 

PUT 

/budgets/:id/status 

Alterar status do 

Sim 

orçamento 

POST 

/budgets/:id/approve 

Aprovar e gerar OS 

Sim 

GET 

POST 

/budgets/:id/pdf 

Gerar e baixar PDF 

Sim 

/budgets/:id/send-wh

Disparar envio 

Sim 

atsapp 

WhatsApp (registra 

log) 

GET 

/budgets/:id/measure

Histórico de medições 

Sim 

ments 

do orçamento 

POST /budgets/parse (Endpoint Principal do Assistente) 

json 

// Request 

{ 

  "client_id": "uuid-ou-null", 

  "text": "Box 4 folhas 200x200 temperado 8mm com instalação" 

} 

// Response 200 

{ 

  "parsed": { 

    "product_type": "Box de Correr 4 Folhas", 

    "template_id": "uuid-do-template", 

    "template_matched": true, 

    "width_cm": 200, 

    "height_cm": 200, 

    "glass_type_id": "uuid-do-vidro", 

    "glass_name": "Temperado 8mm", 

    "include_labor": true, 

    "labor_type_id": "uuid-da-mo", 

    "warnings": [], 

    "ambiguous_fields": [] 

  }, 

  "calculated": { 

    "m2": 4.00, 

    "items": [ 

      { 

        "item_type": "VIDRO", 

        "description": "Box de Correr 4 Folhas - 2,00m x 2,00m (4,00m²)", 

        "quantity": 4.00, 

        "unit": "m²", 

        "unit_price": 380.00, 

        "total_price": 1520.00, 

        "product_id": "uuid" 

      }, 

      { 

        "item_type": "ACESSORIO", 

        "description": "Kit Box 4 Folhas", 

        "quantity": 1, 

        "unit": "un", 

        "unit_price": 280.00, 

        "total_price": 280.00, 

        "product_id": "uuid" 

      } 

      // ... demais itens do template 

    ], 

    "subtotal": 2864.00, 

    "total": 2864.00 

 
  }, 

  "budget": { 

    "id": "uuid", 

    "number": 158, 

    "status": "EM_ELABORACAO", 

    "created_at": "2026-06-09T14:30:00Z" 

  } 

} 

5.2.4 Visits (Visita Técnica) 

Método 

Rota 

Descrição 

Auth 

POST 

/visits/schedule 

Agendar visita técnica 

Sim 

PUT 

/visits/:id 

Atualizar agendamento 

Sim 

POST 

/visits/:id/measure 

Registrar medição real 

Sim 

(com fotos) 

GET 

/visits/budget/:bud

Ver agendamentos de 

Sim 

getId 

um orçamento 

POST /visits/:id/measure 

json 

// Request (multipart/form-data) 

{ 

  "real_width_cm": 198.5, 

  "real_height_cm": 201.0, 

  "obs": "Parede fora de esquadro no canto direito", 

  "photos": [FILE, FILE]  // Até 5 arquivos de imagem 

} 

// Response 200 

{ 

  "measurement": { 

    "id": "uuid", 

 
    "original_width": 200.00, 

    "original_height": 200.00, 

    "real_width": 198.50, 

    "real_height": 201.00, 

    "variance_pct": -0.63, 

    "budget_recalculated": true, 

    "new_total": 2854.50, 

    "photos": ["url1", "url2"] 

  } 

} 

5.2.5 Orders (OS / Produção) 

Método 

Rota 

Descrição 

Auth 

GET 

/orders 

Listar OS (com ﬁltros, 

Sim 

status) 

GET 

PUT 

/orders/:id 

Detalhes da OS 

/orders/:id/status 

Atualizar status 

(Kanban drag) 

Sim 

Sim 

POST 

/orders/:id/purchase

Gerar lista de compras 

Sim 

-list 

GET 

/orders/:id/purchase

Visualizar lista de 

Sim 

-list 

compras 

PUT 

/orders/:id/purchase

Marcar como enviada 

Sim 

-list/mark-sent 

ao distribuidor 

PUT 

/orders/:id/purchase

Marcar como 

Sim 

-list/mark-purchased 

comprada 

GET 

/orders/kanban 

Dados para o quadro 

Sim 

Kanban 

5.2.6 Schedule (Agenda) 

Método 

Rota 

Descrição 

Auth 

GET 

/schedule 

Eventos da semana/mês 

Sim 

(?start=, ?end=) 

POST 

/schedule 

Criar evento (visita ou 

Sim 

instalação) 

PUT 

/schedule/:id 

Atualizar evento 

DELETE 

/schedule/:id 

Cancelar evento 

Sim 

Sim 

PUT 

/schedule/:id/mo

Reagendar (drag-drop): { 

Sim 

ve 

start_time, end_time 

} 

GET 

/schedule/confli

Veriﬁcar conﬂitos: 

Sim 

cts 

?team_member_id=&star

t=&end= 

5.2.7 Installs (Baixa de Instalação) 

Método 

Rota 

Descrição 

Auth 

POST 

/installs/:orderId/c

Finalizar instalação 

Sim 

omplete 

(fotos + assinatura) 

GET 

/installs/:orderId/d

Gerar PDF do dossiê de 

Sim 

ossier 

conclusão 

POST /installs/:orderId/complete 

json 

// Request (multipart/form-data) 

{ 

  "photos": [FILE, FILE],  // Mínimo 1, máximo 5 

  "signature": FILE,       // PNG da assinatura (canvas) 

  "signed_by_name": "João Silva", 

  "refused": false, 

  "obs": "Cliente satisfeito. Deixar silicone secar 24h." 

} 

// Response 200 

{ 

  "order_id": "uuid", 

  "new_status": "CONCLUIDO_AGUARDANDO_PAGAMENTO", 

  "photos": ["url1", "url2"], 

  "signature_url": "url", 

  "receivable_balance": 1787.00 

} 

5.2.8 Finance (Financeiro) 

Método 

Rota 

Descrição 

Auth 

GET 

/finance/receivable 

Painel de contas a 

Sim 

receber 

 
GET 

/finance/receivable/

Resumo (totais em 

Sim 

summary 

aberto, vencido, 

previsto) 

POST 

/finance/payments 

Registrar pagamento 

Sim 

(entrada ou saldo) 

GET 

/finance/payments 

Histórico de 

Sim 

pagamentos 

POST 

/finance/send-bill/:

Enviar cobrança via 

Sim 

orderId 

WhatsApp 

5.2.9 Conﬁg (Conﬁgurações) 

Método 

Rota 

Descrição 

Auth 

GET/POST/PUT/DE

/config/glass 

CRUD tipos de vidro 

Sim 

LETE 

GET/POST/PUT/DE

/config/accesso

CRUD acessórios 

Sim 

LETE 

ries 

GET/POST/PUT/DE

/config/labor 

CRUD mão de obra 

Sim 

LETE 

GET/POST/PUT/DE

/config/templat

CRUD templates 

Sim 

LETE 

es 

GET/PUT 

/config/company 

Dados da empresa 

Sim 

(logo, CNPJ, etc) 

GET/PUT 

/config/paramet

Parâmetros globais 

Sim 

ers 

(arredondamento, 

margens) 

5.2.10 Sync (Oﬄine) 

Método 

Rota 

Descrição 

POST 

/sync/push 

Enviar dados oﬄine 

acumulados 

Auth 

Sim 

GET 

/sync/pull 

Puxar atualizações desde 

Sim 

timestamp 

6. ESTRATÉGIA DE AUTENTICAÇÃO E AUTORIZAÇÃO 

6.1 Fluxo de Autenticação 

text 

┌──────────┐     ┌──────────┐     ┌──────────┐ 
│  CLIENT  │     │  SERVER  │     │   DB     │ 
└────┬─────┘     └────┬─────┘     └────┬─────┘ 
     │                │                │ 
     │ POST /auth/login                │ 
     │ {email, password}               │ 
     │───────────────>│                │ 
     │                │ SELECT user    │ 
     │                │───────────────>│ 
     │                │<───────────────│ 
     │                │ bcrypt.compare │ 
     │                │                │ 
     │  200 OK        │                │ 
     │  {accessToken, │                │ 

 
     │   refreshToken}│                │ 
     │<───────────────│                │ 
     │                │                │ 
     │ (Armazena accessToken em memória, refreshToken em httpOnly cookie)  
│ 
     │                │                │ 
     │ GET /clients (Authorization: Bearer accessToken) 
     │───────────────>│                │ 
     │                │ jwt.verify     │ 
     │                │ (se expirado:  │ 
     │                │  401 Unauthorized) 
     │                │                │ 
     │                │                │ 
     │ (Se 401, tenta POST /auth/refresh com refreshToken) 
     │ POST /auth/refresh              │ 
     │ {refreshToken} │                │ 
     │───────────────>│                │ 
     │                │ jwt.verify     │ 
     │                │ (refresh secret) 
     │                │                │ 
     │  200 OK        │                │ 
     │  {accessToken} │                │ 
     │<───────────────│                │ 

     │                │                │ 

6.2 Conﬁguração JWT 

typescript 

// backend/src/config/env.ts 

export const JWT_CONFIG = { 

  ACCESS_TOKEN_SECRET: process.env.JWT_ACCESS_SECRET!, 

  ACCESS_TOKEN_EXPIRES_IN: '15m',      // Curto (segurança) 

  REFRESH_TOKEN_SECRET: process.env.JWT_REFRESH_SECRET!, 

  REFRESH_TOKEN_EXPIRES_IN: '7d',      // Longo (conveniência) 

  BCRYPT_SALT_ROUNDS: 12, 

}; 

6.3 Middleware de Autenticação 

typescript 

// backend/src/middleware/auth.ts 

import { Request, Response, NextFunction } from 'express'; 

import jwt from 'jsonwebtoken'; 

export interface AuthRequest extends Request { 

  userId?: string; 

  userRole?: string; 

} 

export function authenticate(req: AuthRequest, res: Response, next: 

NextFunction) { 

  const authHeader = req.headers.authorization; 

  if (!authHeader || !authHeader.startsWith('Bearer ')) { 

    return res.status(401).json({ error: 'Token não fornecido' }); 

  } 

  const token = authHeader.split(' ')[1]; 

  try { 

    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET!) as { 

      userId: string; 

      role: string; 

    }; 

    req.userId = decoded.userId; 

    req.userRole = decoded.role; 

    next(); 

  } catch (error) { 

    if (error instanceof jwt.TokenExpiredError) { 

      return res.status(401).json({ error: 'Token expirado', code: 

'TOKEN_EXPIRED' }); 

    } 

    return res.status(401).json({ error: 'Token inválido' }); 

  } 

} 

// Middleware de autorização por role 

export function authorize(...roles: string[]) { 

  return (req: AuthRequest, res: Response, next: NextFunction) => { 

    if (!req.userRole || !roles.includes(req.userRole)) { 

      return res.status(403).json({ error: 'Acesso negado' }); 

    } 

    next(); 

  }; 

} 

 
 
   
 
 
 
6.4 Refresh Token (HttpOnly Cookie) 

O refresh token NÃO é enviado em JSON. É armazenado em cookie httpOnly: 

typescript 

// No login 

res.cookie('refreshToken', refreshToken, { 

  httpOnly: true, 

  secure: process.env.NODE_ENV === 'production', 

  sameSite: 'strict', 

  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 dias 

  path: '/api/v1/auth', 

}); 

res.json({ accessToken, user }); 

7. ESTRATÉGIA DE OFFLINE E SINCRONIZAÇÃO 

7.1 Escopo do Oﬄine 

Apenas duas telas funcionam oﬄine: 

1.  Registro de Medição (RF-VIS-002) 
2.  Baixa de Instalação (RF-INST-003) 

As demais telas exigem conexão. 

7.2 Arquitetura Oﬄine 

text 

┌─────────────────────────────────────────────────────────┐ 
│                    FRONTEND (Browser)                    │ 
│                                                         │ 
│  ┌─────────────────┐    ┌────────────────────────────┐  │ 
│  │  Online Check   │    │     IndexedDB (Offline)    │  │ 
│  │  (navigator.    │    │                            │  │ 
│  │   onLine)       │    │  ┌──────────────────────┐  │  │ 

 
 
│  └────────┬────────┘    │  │ pendingMeasurements  │  │  │ 
│           │             │  └──────────────────────┘  │  │ 
│      ┌────┴────┐        │  ┌──────────────────────┐  │  │ 
│      │ ONLINE? │        │  │ pendingInstalls      │  │  │ 
│      └────┬────┘        │  └──────────────────────┘  │  │ 
│       SIM │ NÃO         │  ┌──────────────────────┐  │  │ 
│           │             │  │ pendingPhotos        │  │  │ 
│      ┌────┴────┐        │  │ (Blobs)              │  │  │ 
│      │ POST p/ │        │  └──────────────────────┘  │  │ 
│      │ API     │        └────────────────────────────┘  │ 
│      └─────────┘                 │                      │ 
│                                  │ (quando online)      │ 
│                                  ▼                      │ 
│                          ┌──────────────┐               │ 
│                          │ Sync Manager │               │ 
│                          │ (Service     │               │ 
│                          │  Worker)     │               │ 
│                          └──────┬───────┘               │ 
│                                 │ POST /sync/push       │ 
└─────────────────────────────────┼───────────────────────┘ 
                                  ▼ 
                          ┌──────────────┐ 
                          │   BACKEND    │ 
                          │  /sync/push  │ 

                          └──────────────┘ 

7.3 Service Worker (sw.js) 

javascript 

// frontend/public/sw.js 

const CACHE_NAME = 'vidracaria-v1'; 

const OFFLINE_URL = '/offline.html'; 

self.addEventListener('install', (event) => { 

  event.waitUntil( 

    caches.open(CACHE_NAME).then((cache) => { 

      return cache.addAll([ 

        OFFLINE_URL, 

        '/assets/index.js', 

        '/assets/index.css', 

      ]); 

    }) 

 
  ); 

}); 

self.addEventListener('fetch', (event) => { 

  // Para chamadas de API, tentar network primeiro 

  if (event.request.url.includes('/api/')) { 

    event.respondWith( 

      fetch(event.request).catch(() => { 

        // Se falhar, retornar resposta offline apropriada 

        return new Response(JSON.stringify({  

          error: 'OFFLINE', 

          message: 'Salvo localmente. Será sincronizado ao reconectar.'  

        }), { 

          status: 503, 

          headers: { 'Content-Type': 'application/json' } 

        }); 

      }) 

    ); 

  } else { 

    // Para assets, cache-first 

    event.respondWith( 

      caches.match(event.request).then((response) => { 

        return response || fetch(event.request); 

      }) 

    ); 

  } 

}); 

// Sincronização em background 

self.addEventListener('sync', (event) => { 

  if (event.tag === 'sync-pending') { 

    event.waitUntil(syncPendingData()); 

  } 

}); 

async function syncPendingData() { 

  const db = await openIndexedDB(); 

  const pending = await db.getAll('pendingSync'); 

  for (const item of pending) { 

    try { 

      const response = await fetch('/api/v1/sync/push', { 

        method: 'POST', 

        headers: { 'Content-Type': 'application/json' }, 

        body: JSON.stringify(item), 

      }); 

 
 
 
   
      if (response.ok) { 

        await db.delete('pendingSync', item.id); 

      } 

    } catch (error) { 

      console.error('Sync failed for item:', item.id); 

    } 

  } 

} 

7.4 Hook useOﬄine (Frontend) 

typescript 

// frontend/src/hooks/useOffline.ts 

import { useState, useEffect } from 'react'; 

import { openDB } from 'idb'; 

const DB_NAME = 'vidracaria-offline'; 

const STORE_NAME = 'pendingSync'; 

export function useOffline() { 

  const [isOnline, setIsOnline] = useState(navigator.onLine); 

  useEffect(() => { 

    const handleOnline = () => setIsOnline(true); 

    const handleOffline = () => setIsOnline(false); 

    window.addEventListener('online', handleOnline); 

    window.addEventListener('offline', handleOffline); 

    return () => { 

      window.removeEventListener('online', handleOnline); 

      window.removeEventListener('offline', handleOffline); 

    }; 

  }, []); 

  async function saveOffline(type: 'measurement' | 'install', data: any) { 

    const db = await openDB(DB_NAME, 1, { 

      upgrade(db) { 

        if (!db.objectStoreNames.contains(STORE_NAME)) { 

          db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: 

true }); 

       
 
 
 
     
     
 
        } 

      }, 

    }); 

    await db.add(STORE_NAME, { 

      type, 

      data, 

      created_at: new Date().toISOString(), 

      synced: false, 

    }); 

    // Registrar sync no Service Worker 

    if ('serviceWorker' in navigator && 'SyncManager' in window) { 

      const registration = await navigator.serviceWorker.ready; 

      await registration.sync.register('sync-pending'); 

    } 

  } 

  return { isOnline, saveOffline }; 

} 

8. ESTRATÉGIA DE ARMAZENAMENTO DE ARQUIVOS 

8.1 Tipos de Arquivo e Destino 

Tipo 

Origem 

Destino 

Tamanho 

Máx 

Logo da 

empresa 

Fotos de 

medição 

Upload único 

S3/MinIO → logos/ 

2 MB 

(conﬁg) 

Câmera (mobile) 

S3/MinIO → 

5 MB cada 

measurements/{budget

Id}/ 

     
 
 
 
Fotos de 

instalação 

Câmera (mobile) 

S3/MinIO → 

5 MB cada 

installs/{orderId}/ 

Assinatura 

Canvas (mobile) 

S3/MinIO → 

500 KB 

(PNG) 

signatures/{orderId}

/ 

PDF de 

Gerado no 

S3/MinIO → 

2 MB 

orçamento 

backend 

budgets/{budgetId}/ 

Comprovantes 

Upload (mobile) 

S3/MinIO → 

3 MB 

receipts/{paymentId}

/ 

Anexos do 

Upload 

S3/MinIO → 

10 MB cada 

cliente 

attachments/{clientI

d}/ 

8.2 Conﬁguração do Storage 

typescript 

// backend/src/config/storage.ts 

import { S3Client } from '@aws-sdk/client-s3'; 

export const s3Client = new S3Client({ 

  endpoint: process.env.S3_ENDPOINT || 'http://localhost:9000', // MinIO 

local 

  region: process.env.S3_REGION || 'us-east-1', 

  credentials: { 

    accessKeyId: process.env.S3_ACCESS_KEY!, 

    secretAccessKey: process.env.S3_SECRET_KEY!, 

  }, 

  forcePathStyle: true, // Necessário para MinIO 

}); 

export const BUCKETS = { 

 
 
  PHOTOS: process.env.S3_BUCKET_PHOTOS || 'vidracaria-photos', 

  DOCUMENTS: process.env.S3_BUCKET_DOCS || 'vidracaria-documents', 

}; 

8.3 Upload com Multer (Middleware) 

typescript 

// backend/src/middleware/upload.ts 

import multer from 'multer'; 

import multerS3 from 'multer-s3'; 

import { s3Client, BUCKETS } from '../config/storage'; 

import { v4 as uuidv4 } from 'uuid'; 

export const uploadMeasurementPhoto = multer({ 

  storage: multerS3({ 

    s3: s3Client, 

    bucket: BUCKETS.PHOTOS, 

    metadata: (req, file, cb) => { 

      cb(null, { fieldName: file.fieldname }); 

    }, 

    key: (req, file, cb) => { 

      const budgetId = req.params.budgetId || req.params.id; 

      const filename = 

`measurements/${budgetId}/${uuidv4()}-${file.originalname}`; 

      cb(null, filename); 

    }, 

  }), 

  limits: { 

    fileSize: 5 * 1024 * 1024, // 5 MB 

    files: 5, 

  }, 

  fileFilter: (req, file, cb) => { 

    const allowed = ['image/jpeg', 'image/png', 'image/webp']; 

    if (allowed.includes(file.mimetype)) { 

      cb(null, true); 

    } else { 

      cb(new Error('Formato de imagem não permitido')); 

    } 

  }, 

}); 

 
8.4 Compressão de Imagens (Frontend) 

typescript 

// frontend/src/hooks/useCamera.ts 

export async function compressImage(file: File, maxWidth = 1200): 

Promise<File> { 

  return new Promise((resolve) => { 

    const reader = new FileReader(); 

    reader.onload = (e) => { 

      const img = new Image(); 

      img.onload = () => { 

        const canvas = document.createElement('canvas'); 

        let width = img.width; 

        let height = img.height; 

        if (width > maxWidth) { 

          height = (maxWidth / width) * height; 

          width = maxWidth; 

        } 

        canvas.width = width; 

        canvas.height = height; 

        const ctx = canvas.getContext('2d')!; 

        ctx.drawImage(img, 0, 0, width, height); 

        canvas.toBlob((blob) => { 

          resolve(new File([blob!], file.name, { type: 'image/jpeg' })); 

        }, 'image/jpeg', 0.85); // Qualidade 85% 

      }; 

      img.src = e.target?.result as string; 

    }; 

    reader.readAsDataURL(file); 

  }); 

} 

9. DIAGRAMAS DE SEQUÊNCIA (FLUXOS CRÍTICOS) 

9.1 Fluxo: Assistente de Orçamento 

 
 
 
 
text 

┌─────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────┐ 
│Vidraceiro│     │ Frontend │     │ Backend  │     │ Database │     │Cache 
│ 
└────┬─────┘     └────┬─────┘     └────┬─────┘     └────┬─────┘     └──┬───┘ 
     │                │                │                │              │ 
     │ Digita texto   │                │                │              │ 
     │───────────────>│                │                │              │ 
     │                │ POST /budgets/parse            │              │ 
     │                │ {client_id, text}              │              │ 
     │                │───────────────>│                │              │ 
     │                │                │                │              │ 
     │                │                │ Parser.process(text)          │ 
     │                │                │────────┐       │              │ 
     │                │                │        │ Extrair parâmetros   │ 
     │                │                │<───────┘       │              │ 
     │                │                │                │              │ 
     │                │                │ Buscar templates              │ 
     │                │                │──────────────────────────────>│ 
     │                │                │<──────────────────────────────│ 
     │                │                │ (Redis: templates + glass +   │ 
     │                │                │  accessories + labor)         │ 
     │                │                │                │              │ 
     │                │                │ Calculator.calculate(parsed,  │ 
     │                │                │   template, config)           │ 
     │                │                │────────┐       │              │ 
     │                │                │        │ m², preços, totais   │ 
     │                │                │<───────┘       │              │ 
     │                │                │                │              │ 
     │                │                │ INSERT budget + budget_items  │ 
     │                │                │──────────────────────────────>│ 
     │                │                │<──────────────────────────────│ 
     │                │                │                │              │ 
     │                │  200 OK (parsed + calculated + budget)         │ 
     │                │<───────────────│                │              │ 
     │                │                │                │              │ 
     │ Exibe pré-vis. │                │                │              │ 
     │<───────────────│                │                │              │ 

     │                │                │                │              │ 

9.2 Fluxo: Baixa de Instalação (Oﬄine → Online) 

text 

┌─────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐ 
│Instalador│    │ Frontend │     │IndexedDB │     │ Backend  │ 
└────┬─────┘     └────┬─────┘     └────┬─────┘     └────┬─────┘ 
     │                │                │                │ 
     │ Tira fotos +   │                │                │ 
     │ assinatura     │                │                │ 
     │───────────────>│                │                │ 
     │                │                │                │ 
     │                │ navigator.onLine?               │ 
     │                │────────┐       │                │ 
     │                │  FALSE │       │                │ 
     │                │<───────┘       │                │ 
     │                │                │                │ 
     │                │ saveOffline()  │                │ 
     │                │───────────────>│                │ 
     │                │  (fotos Blob,  │                │ 
     │                │   dados JSON)  │                │ 
     │                │                │                │ 
     │ "Salvo! Sincronizado ao conectar"               │ 
     │<───────────────│                │                │ 
     │                │                │                │ 
     │   ...tempo...  │                │                │ 
     │                │                │                │ 
     │                │ (online event) │                │ 
     │                │────────┐       │                │ 
     │                │  Sync  │       │                │ 
     │                │<───────┘       │                │ 
     │                │                │                │ 
     │                │ getAll('pendingSync')           │ 
     │                │───────────────>│                │ 
     │                │<───────────────│                │ 
     │                │                │                │ 
     │                │ POST /sync/push (multipart)     │ 
     │                │────────────────────────────────>│ 
     │                │                │                │ 
     │                │                │ Processar upload│ 
     │                │                │────────┐       │ 
     │                │                │ Salvar no S3   │ 
     │                │                │ Atualizar OS   │ 
     │                │                │<───────┘       │ 
     │                │                │                │ 
     │                │  200 OK        │                │ 
     │                │<────────────────────────────────│ 
     │                │                │                │ 
     │                │ delete('pendingSync', id)       │ 
     │                │───────────────>│                │ 

     │                │                │                │ 
     │ Notificação: "Sincronizado com sucesso"          │ 
     │<───────────────│                │                │ 

     │                │                │                │ 

10. MÁQUINA DE ESTADOS DAS ENTIDADES 

10.1 Orçamento (Budget) 

text 

                   ┌──────────────┐ 
                    │ EM_ELABORACAO│ 
                    └──────┬───────┘ 
                           │ 
              ┌────────────┼────────────┐ 
              │            │            │ 
              ▼            ▼            ▼ 
     ┌────────────────┐ ┌──────────┐ ┌───────────┐ 
     │ENVIADO_AGUARD. │ │INCOMPLETO│ │ (excluir) │ 
     │  APROVACAO     │ └────┬─────┘ └───────────┘ 
     └───────┬────────┘      │ 
             │               │ editar 
             │               ▼ 
             │        ┌──────────────┐ 
             │        │ EM_ELABORACAO│ (volta) 
             │        └──────────────┘ 
             │ 
    ┌────────┼────────┐ 
    │        │        │ 
    ▼        ▼        ▼ 
┌────────┐┌────────┐┌──────────┐ 
│RECUSADO││EXPIRADO││APROVADO  │ 
└────────┘└────────┘│(verbal)  │ 
                    └────┬─────┘ 
                         │ 
                         ▼ 
                 ┌──────────────────┐ 
                 │AGUARDANDO_MEDICAO│ 
                 └────────┬─────────┘ 

 
                          │ 
                          ▼ 
                 ┌──────────────────┐ 
                 │MEDICAO_REALIZADA │ 
                 └────────┬─────────┘ 
                          │ 
                          ▼ 
                 ┌──────────────────┐ 
                 │APROVADO_OS_GERADA│ (congelado) 

                 └──────────────────┘ 

10.2 Ordem de Serviço (Work Order) 

text 

┌───────────────────┐ 
│ AGUARDANDO_COMPRA │ 
└────────┬──────────┘ 
         │ marcar como comprado 
         ▼ 
┌───────────────────┐ 
│ MATERIAIS_COMPRADOS│ 
└────────┬──────────┘ 
         │ iniciar corte 
         ▼ 
┌───────────────────┐ 
│ EM_CORTE_MONTAGEM │ 
└────────┬──────────┘ 
         │ finalizar produção 
         ▼ 
┌───────────────────────┐ 
│ PRONTO_PARA_INSTALACAO│ 
└────────┬──────────────┘ 
         │ agendar + iniciar 
         ▼ 
┌───────────────┐ 
│ EM_INSTALACAO │ 
└────────┬──────┘ 
         │ baixa (foto + assinatura) 
         ▼ 
┌──────────────────────────────┐ 
│ CONCLUIDO_AGUARDANDO_PAGAMENTO│ 
└────────┬─────────────────────┘ 

         │ pagamento registrado 
         ▼ 
┌────────────┐ 
│ FINALIZADO │ 

└────────────┘ 

11. ALGORITMO DO PARSER DE ORÇAMENTO 

(IMPLEMENTAÇÃO) 

typescript 

// backend/src/modules/budgets/parser.ts 

interface ParsedBudget { 

  product_type: string | null; 

  template_id: string | null; 

  template_matched: boolean; 

  width_cm: number | null; 

  height_cm: number | null; 

  glass_type_id: string | null; 

  glass_name: string | null; 

  include_labor: boolean; 

  labor_type_id: string | null; 

  client_name: string | null; 

  warnings: string[]; 

  ambiguous_fields: string[]; 

} 

// ========================================== 

// ETAPA 1: Tokenização e Extração 

// ========================================== 

function extractProductType(text: string): { type: string; subtype: string; 

folhas: number } | null { 

  const normalized = text.toLowerCase(); 

  // Tabela de palavras-chave principais (Seção 3 do SRS) 

  const productPatterns = [ 

    { pattern: /box.*(?:de\s+)?canto/, type: 'BOX', subtype: 'CANTO' }, 

    { pattern: /box.*4\s*folhas/, type: 'BOX', subtype: 'CORRER_4F' }, 

    { pattern: /box.*2\s*folhas/, type: 'BOX', subtype: 'CORRER_2F' }, 

 
 
 
 
   
    { pattern: /box/, type: 'BOX', subtype: 'CORRER_2F' }, // Default: 2F 

    { pattern: /janela.*(?:de\s+)?abrir|maxim[-\s]?ar/, type: 'JANELA', 

subtype: 'ABRIR' }, 

    { pattern: /janela.*4\s*folhas/, type: 'JANELA', subtype: 'CORRER_4F' 

}, 

    { pattern: /janela/, type: 'JANELA', subtype: 'CORRER_2F' }, // 

Default: 2F 

    { pattern: /porta.*(?:de\s+)?correr|porta.*deslizante/, type: 'PORTA', 

subtype: 'CORRER_1F' }, 

    { pattern: /porta.*vidro/, type: 'PORTA', subtype: 'CORRER_1F' }, 

    { pattern: /espelho/, type: 'ESPELHO', subtype: 'MOLDURA' }, 

    { pattern: /tampo|mesa.*vidro/, type: 'TAMPO_MESA', subtype: 'PADRAO' 

}, 

    { pattern: /sacada|envidra[cç]amento|fechamento.*varanda/, type: 

'SACADA', subtype: 'RETRATIL' }, 

    { pattern: /guarda[-\s]?corpo|parapeito/, type: 'GUARDA_CORPO', 

subtype: 'PADRAO' }, 

    { pattern: /fachada|pele.*vidro/, type: 'FACHADA', subtype: 'PADRAO' }, 

    { pattern: /divis[oó]ria/, type: 'DIVISORIA', subtype: 'PADRAO' }, 

    { pattern: /cobertura|telhado.*vidro/, type: 'COBERTURA', subtype: 

'PADRAO' }, 

  ]; 

  for (const { pattern, type, subtype } of productPatterns) { 

    if (pattern.test(normalized)) { 

      const folhas = extractFolhas(normalized); 

      return { type, subtype, folhas }; 

    } 

  } 

  return null; 

} 

function extractFolhas(text: string): number { 

  const match = text.match(/(\d+)\s*folhas?/); 

  return match ? parseInt(match[1]) : 2; // Default 2 

} 

function extractMeasures(text: string): { width: number | null; height: 

number | null } { 

  // Padrões aceitos: 

  // "200x200", "2,00x2,00", "2.00x2.00", "200cm x 200cm", "2m x 2m" 

     
     
     
   
   
 
 
   
  const patterns = [ 

    /(\d+[,.]?\d*)\s*(?:cm|m)?\s*x\s*(\d+[,.]?\d*)\s*(?:cm|m)?/i, 

    /(\d+[,.]?\d*)\s*(?:cm|m)?\s*por\s*(\d+[,.]?\d*)\s*(?:cm|m)?/i, 

  ]; 

  for (const pattern of patterns) { 

    const match = text.match(pattern); 

    if (match) { 

      let width = parseFloat(match[1].replace(',', '.')); 

      let height = parseFloat(match[2].replace(',', '.')); 

      // Se valores < 10, provavelmente está em metros. Converter para cm. 

      if (width < 10) width *= 100; 

      if (height < 10) height *= 100; 

      return { width: Math.round(width * 10) / 10, height: 

Math.round(height * 10) / 10 }; 

    } 

  } 

  return { width: null, height: null }; 

} 

function extractGlassType(text: string): { category: string | null; 

thickness: number | null } { 

  const normalized = text.toLowerCase(); 

  let category: string | null = null; 

  if (/temperado/.test(normalized)) category = 'Temperado'; 

  else if (/laminado/.test(normalized)) category = 'Laminado'; 

  else if (/duplo|insulado/.test(normalized)) category = 'Duplo'; 

  else if (/espelho/.test(normalized)) category = 'Espelho'; 

  else if (/comum/.test(normalized)) category = 'Comum'; 

  const thicknessMatch = normalized.match(/(\d+)\s*mm/); 

  const thickness = thicknessMatch ? parseInt(thicknessMatch[1]) : null; 

  return { category, thickness }; 

} 

function extractLaborRequest(text: string): boolean { 

  const normalized = text.toLowerCase(); 

  return 

/instala[cç][aã]o|instalado|colocar|m[aã]o\s*de\s*obra/.test(normalized); 

} 

   
       
       
   
 
   
   
   
   
 
// ========================================== 

// ETAPA 2: Busca de Template 

// ========================================== 

async function findTemplate( 

  productType: { type: string; subtype: string } | null 

): Promise<Template | null> { 

  if (!productType) return null; 

  // Buscar na tabela product_templates pela categoria 

  // que corresponde ao type/subtype 

  const template = await db('product_templates') 

    .where('category', productType.type) 

    .where('is_active', true) 

    .first(); 

  return template || null; 

} 

// ========================================== 

// ETAPA 3: Parser Principal 

// ========================================== 

export async function parseBudgetText( 

  text: string 

): Promise<ParsedBudget> { 

  const warnings: string[] = []; 

  const ambiguous_fields: string[] = []; 

  // Extrair parâmetros 

  const productType = extractProductType(text); 

  const measures = extractMeasures(text); 

  const glassType = extractGlassType(text); 

  const includeLabor = extractLaborRequest(text); 

  if (!productType) { 

    warnings.push('Tipo de produto não identificado. O orçamento será 

criado apenas com os dados informados.'); 

    ambiguous_fields.push('product_type'); 

  } 

  if (!measures.width || !measures.height) { 

    warnings.push('Medidas não identificadas. Informe no formato: largura x 

altura (ex.: 200x200).'); 

    ambiguous_fields.push('width', 'height'); 

 
 
   
   
 
 
   
   
   
  } 

  if (!glassType.category || !glassType.thickness) { 

    warnings.push('Tipo de vidro não identificado completamente. Será 

necessário selecionar manualmente.'); 

    ambiguous_fields.push('glass_type'); 

  } 

  // Buscar template 

  let template = null; 

  if (productType) { 

    template = await findTemplate(productType); 

    if (!template) { 

      warnings.push(`Nenhum template encontrado para "${productType.type}". 

Acessórios deverão ser adicionados manualmente.`); 

      ambiguous_fields.push('template'); 

    } 

  } 

  // Buscar vidro 

  let glassId = null; 

  let glassName = null; 

  if (glassType.category && glassType.thickness) { 

    const glass = await db('glass_prices') 

      .where('category', glassType.category) 

      .where('thickness_mm', glassType.thickness) 

      .first(); 

    if (glass) { 

      glassId = glass.id; 

      glassName = glass.name; 

    } else { 

      warnings.push(`Vidro ${glassType.category} ${glassType.thickness}mm 

não encontrado na tabela de preços.`); 

      ambiguous_fields.push('glass_type'); 

    } 

  } 

  return { 

    product_type: productType ? `${productType.type} 

${productType.subtype}` : null, 

    template_id: template?.id || null, 

    template_matched: !!template, 

    width_cm: measures.width, 

    height_cm: measures.height, 

    glass_type_id: glassId, 

   
   
   
     
   
    glass_name: glassName, 

    include_labor: includeLabor, 

    labor_type_id: null, // Será definido pelo template ou manualmente 

    client_name: null, // Extraído separadamente 

    warnings, 

    ambiguous_fields, 

  }; 

} 

12. PADRÕES DE CÓDIGO E CONVENÇÕES 

12.1 Nomenclatura 

Elemento 

Convenção 

Exemplo 

Arquivos 

kebab-case 

budget-service.ts 

Componentes React 

PascalCase 

BudgetNewPage.tsx 

Funções/ Métodos 

camelCase 

parseBudgetText() 

Tabelas BD 

snake_case 

work_orders 

Colunas BD 

snake_case 

created_at 

ENUMs BD 

UPPER_SNAKE 

EM_ELABORACAO 

Variáveis ambiente 

UPPER_SNAKE 

JWT_ACCESS_SECRET 

Constantes 

UPPER_SNAKE 

MAX_PHOTOS = 5 

12.2 Estrutura de Respostas API 

 
typescript 

// Sucesso 

{ 

  "data": { ... }, 

  "meta": { 

    "page": 1, 

    "limit": 20, 

    "total": 150, 

    "totalPages": 8 

  } 

} 

// Erro 

{ 

  "error": { 

    "code": "VALIDATION_ERROR", 

    "message": "Descrição legível do erro", 

    "details": [ 

      { "field": "width_cm", "message": "Largura deve ser maior que 0" } 

    ] 

  } 

} 

12.3 Validação com Zod 

typescript 

// backend/src/modules/budgets/budgets.schema.ts 

import { z } from 'zod'; 

export const parseBudgetSchema = z.object({ 

  body: z.object({ 

    client_id: z.string().uuid().nullable(), 

    text: z.string().min(10, 'Descreva o serviço com mais 

detalhes').max(1000), 

  }), 

}); 

export const createMeasurementSchema = z.object({ 

  body: z.object({ 

    real_width_cm: z.number().positive().max(600), 

    real_height_cm: z.number().positive().max(600), 

    obs: z.string().max(500).optional(), 

 
 
 
  }), 

}); 

13. PLANO DE TESTES 

13.1 Tipos de Teste 

Tipo 

Escopo 

Ferramenta 

Unitários 

Services, Parser, Calculator 

Jest 

Integração 

API Endpoints 

Supertest + Jest 

E2E 

Fluxos críticos 

Playwright 

Oﬄine 

Service Worker + IndexedDB 

Playwright + Chrome DevTools 

13.2 Cenários de Teste Críticos 

Parser de Orçamento 

typescript 

describe('Parser - Budget Text', () => { 

  it('deve extrair box 4 folhas corretamente', () => { 

    const result = parseBudgetText('Box 4 folhas 200x200 temperado 8mm com 

instalação'); 

    expect(result.product_type).toBe('BOX CORRER_4F'); 

    expect(result.width_cm).toBe(200); 

    expect(result.height_cm).toBe(200); 

    expect(result.include_labor).toBe(true); 

  }); 

  it('deve aceitar medidas em metros', () => { 

 
 
    const result = parseBudgetText('Janela 2,50 x 2,40 com vidro comum 

6mm'); 

    expect(result.width_cm).toBe(250); 

    expect(result.height_cm).toBe(240); 

  }); 

  it('deve retornar avisos para texto vago', () => { 

    const result = parseBudgetText('Preciso de um vidro'); 

    expect(result.warnings.length).toBeGreaterThan(0); 

    expect(result.ambiguous_fields).toContain('product_type'); 

  }); 

  it('deve extrair medidas com "cm" explícito', () => { 

    const result = parseBudgetText('Box 150cm x 180cm temperado'); 

    expect(result.width_cm).toBe(150); 

    expect(result.height_cm).toBe(180); 

  }); 

  it('deve identificar vidro laminado 10mm', () => { 

    const result = parseBudgetText('Guarda-corpo 300x110 laminado 10mm'); 

    expect(result.glass_type.category).toBe('Laminado'); 

    expect(result.glass_type.thickness).toBe(10); 

  }); 

}); 

Cálculo de Orçamento 

typescript 

describe('Calculator', () => { 

  it('deve calcular m² com arredondamento para cima', () => { 

    const m2 = calculateM2(200, 200); // 2.00 * 2.00 

    expect(m2).toBe(4.00); 

  }); 

  it('deve arredondar medidas para múltiplos de 0.5cm', () => { 

    const rounded = roundMeasure(198.3); // Deve arredondar para 198.5 

    expect(rounded).toBe(198.5); 

  }); 

  it('deve calcular preço total com template', async () => { 

    const items = await calculateBudgetItems(parsedData, template); 

    const total = items.reduce((sum, item) => sum + item.total_price, 0); 

    expect(total).toBeGreaterThan(0); 

 
 
 
 
 
    expect(items.length).toBeGreaterThan(3); // Vidro + acessórios + M.O. 

  }); 

  it('deve aplicar desconto percentual corretamente', () => { 

    const total = applyDiscount(1000, 'PERCENT', 10); 

    expect(total).toBe(900); 

  }); 

  it('deve aplicar desconto fixo corretamente', () => { 

    const total = applyDiscount(1000, 'FIXED', 50); 

    expect(total).toBe(950); 

  }); 

}); 

API Endpoints 

typescript 

describe('POST /api/v1/budgets/parse', () => { 

  it('deve retornar 200 com orçamento calculado', async () => { 

    const res = await request(app) 

      .post('/api/v1/budgets/parse') 

      .set('Authorization', `Bearer ${token}`) 

      .send({ 

        client_id: null, 

        text: 'Box 4 folhas 200x200 temperado 8mm com instalação', 

      }); 

    expect(res.status).toBe(200); 

    expect(res.body.parsed.product_type).toBeDefined(); 

    expect(res.body.calculated.total).toBeGreaterThan(0); 

    expect(res.body.budget.id).toBeDefined(); 

  }); 

  it('deve retornar 400 para texto muito curto', async () => { 

    const res = await request(app) 

      .post('/api/v1/budgets/parse') 

      .set('Authorization', `Bearer ${token}`) 

      .send({ text: 'Box' }); 

    expect(res.status).toBe(400); 

  }); 

}); 

 
 
     
 
     
14. PLANO DE DEPLOY E INFRAESTRUTURA 

14.1 Docker Compose (Desenvolvimento Local) 

yaml 

# docker-compose.yml 

version: '3.8' 

services: 

  postgres: 

    image: postgres:16-alpine 

    environment: 

      POSTGRES_DB: vidracaria 

      POSTGRES_USER: vidracaria 

      POSTGRES_PASSWORD: vidracaria123 

    ports: 

      - "5432:5432" 

    volumes: 

      - pgdata:/var/lib/postgresql/data 

  redis: 

    image: redis:7-alpine 

    ports: 

      - "6379:6379" 

  minio: 

    image: minio/minio:latest 

    command: server /data --console-address ":9001" 

    environment: 

      MINIO_ROOT_USER: minioadmin 

      MINIO_ROOT_PASSWORD: minioadmin 

    ports: 

      - "9000:9000"  # API 

      - "9001:9001"  # Console 

    volumes: 

      - miniodata:/data 

  backend: 

    build: ./backend 

    ports: 

 
 
 
 
 
      - "3001:3001" 

    environment: 

      NODE_ENV: development 

      DATABASE_URL: 

postgresql://vidracaria:vidracaria123@postgres:5432/vidracaria 

      REDIS_URL: redis://redis:6379 

      S3_ENDPOINT: http://minio:9000 

      S3_ACCESS_KEY: minioadmin 

      S3_SECRET_KEY: minioadmin 

      JWT_ACCESS_SECRET: dev-access-secret-change-in-production 

      JWT_REFRESH_SECRET: dev-refresh-secret-change-in-production 

    depends_on: 

      - postgres 

      - redis 

      - minio 

    volumes: 

      - ./backend/src:/app/src 

  frontend: 

    build: ./frontend 

    ports: 

      - "5173:5173" 

    environment: 

      VITE_API_URL: http://localhost:3001/api/v1 

    depends_on: 

      - backend 

    volumes: 

      - ./frontend/src:/app/src 

volumes: 

  pgdata: 

  miniodata: 

14.2 Variáveis de Ambiente (.env.example) 

bash 

# backend/.env.example 

# Database 

DATABASE_URL=postgresql://vidracaria:vidracaria123@localhost:5432/vidracari

a 

 
 
 
 
# Redis 

REDIS_URL=redis://localhost:6379 

# Storage (S3/MinIO) 

S3_ENDPOINT=http://localhost:9000 

S3_REGION=us-east-1 

S3_ACCESS_KEY=minioadmin 

S3_SECRET_KEY=minioadmin 

S3_BUCKET_PHOTOS=vidracaria-photos 

S3_BUCKET_DOCS=vidracaria-documents 

# JWT 

JWT_ACCESS_SECRET=change-this-to-a-random-string 

JWT_REFRESH_SECRET=change-this-to-another-random-string 

# App 

PORT=3001 

NODE_ENV=development 

CORS_ORIGIN=http://localhost:5173 

# WhatsApp (opcional - API Business) 

WHATSAPP_API_URL= 

WHATSAPP_API_KEY= 

# Empresa (dados padrão para PDF) 

COMPANY_NAME=Vidraçaria Fulano de Tal 

COMPANY_CNPJ=XX.XXX.XXX/0001-XX 

COMPANY_PHONE=(11) 99999-9999 

COMPANY_EMAIL=contato@vidracaria.com 

1