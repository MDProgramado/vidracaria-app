#!/bin/bash
# Script de Deploy de Produção - Vidraçaria OS v1.0.0

echo "🚀 Iniciando deploy em produção..."

# 1. Atualizar repositório (se aplicável)
# git pull origin main

# 2. Build das imagens Docker otimizadas
echo "📦 Construindo imagens Docker..."
docker-compose -f docker-compose.prod.yml build

# 3. Subir containers (Postgres, Redis, Backend, Nginx/Frontend)
echo "🚀 Iniciando containers..."
docker-compose -f docker-compose.prod.yml up -d

# 4. Aguardar o banco de dados estar pronto
echo "⏳ Aguardando banco de dados inicializar..."
sleep 10

# 5. Executar Migrations do Knex no container do backend
echo "🔄 Executando migrações do banco de dados..."
docker-compose -f docker-compose.prod.yml exec backend npm run migrate

# 6. Verificação de Saúde (Healthcheck)
echo "✅ Deploy finalizado! Verificando saúde da aplicação..."
curl -f http://localhost:3333/api/health || echo "⚠️ Atenção: Rota de healthcheck falhou."

echo "🎉 Vidraçaria OS v1.0.0 está online!"
