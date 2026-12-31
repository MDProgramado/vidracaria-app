FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build
RUN npm prune --production

# Production stage
FROM node:20-alpine

WORKDIR /app

RUN addgroup -g 1001 -S appgroup && \
    adduser -S appuser -u 1001 -G appgroup

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package*.json ./

RUN mkdir -p /app/uploads /app/backups /app/privado && chown -R appuser:appgroup /app/uploads /app/backups /app/privado

# Instala curl para o healthcheck (necessita de permissões de root antes do USER appuser)
RUN apk add --no-cache curl

USER appuser

EXPOSE 3333

HEALTHCHECK --interval=30s --timeout=3s \
  CMD curl -f http://localhost:3333/health || exit 1

CMD ["node", "dist/index.js"]
