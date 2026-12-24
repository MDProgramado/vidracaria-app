# API Reference - Vidraçaria OS

Esta documentação provê uma visão geral dos endpoints da API RESTful do Vidraçaria OS.

## Autenticação

Todos os endpoints (exceto o `/auth/login`) requerem um token JWT (Bearer Token).
Envie o token no header:
`Authorization: Bearer <seu-token>`

## Principais Endpoints

### 1. Autenticação (`/api/auth`)
- **`POST /auth/login`**: Realiza login com `email` e `password`. Retorna `{ token, user }`.

### 2. Clientes (`/api/clients`)
- **`GET /clients`**: Lista os clientes com paginação (Público: Vendedor, Gerente, Admin).
- **`POST /clients`**: Cria um novo cliente (Requer aceite da política de privacidade para LGPD).
- **`GET /clients/:id`**: Retorna os detalhes e o histórico financeiro/projetos do cliente.

### 3. Orçamentos (`/api/budgets`)
- **`POST /budgets/parse`**: Endpoint mágico. Envie um áudio ou texto longo detalhando o projeto. Retorna o orçamento estruturado.
- **`POST /budgets`**: Salva um orçamento no banco.
- **`PUT /budgets/:id/status`**: Atualiza o status (ex: PENDING -> APPROVED). O gatilho para gerar Ordem de Serviço (Kanban) ocorre na aprovação.

### 4. Kanban de Produção (`/api/production`)
- **`GET /production/kanban`**: Lista cartões (Orçamentos aprovados) ordenados e separados por colunas (Pendente, Comprado, Fabricação, Concluído).

### 5. Equipe e Agenda (`/api/schedule`)
- **`GET /schedule`**: Retorna os eventos, visitas técnicas e instalações. Instaladores visualizam apenas seus próprios eventos.
- **`POST /visits/:id/measure`**: Envia dados e fotos da visita técnica.

### 6. Configurações (`/api/config`)
- **`GET /config/glass-prices`**: (Possui Cache de 1 hora) Retorna a tabela de preços base.

### 7. Dashboard (`/api/dashboard`)
- **`GET /dashboard/summary?period=30d`**: Retorna o agregado de faturamento, lucro, etc. (Apenas GERENTE/ADMIN).

## Códigos de Resposta Padrão
- `200 OK`: Sucesso.
- `201 Created`: Recurso criado.
- `400 Bad Request`: Erro de validação Zod no body.
- `401 Unauthorized`: Token inválido ou não fornecido.
- `403 Forbidden`: O seu cargo (Role) não permite acesso.
- `429 Too Many Requests`: Proteção anti-DDoS e Rate Limit ativados.
- `500 Internal Server Error`: Falha imprevista, documentada no log Winston.
