# Guia de Deploy

Este guia cobre como fazer deploy do **Hono Flash** em diferentes plataformas.

## Pré-requisitos

Antes de fazer deploy, certifique-se de ter:

1. ✅ Conta no [Neon](https://neon.tech/) (PostgreSQL)
2. ✅ Conta no [Upstash](https://upstash.com/) (Redis)
3. ✅ Variáveis de ambiente configuradas
4. ✅ Migrations aplicadas
5. ✅ Seeders executados (se necessário)

## Variáveis de Ambiente

### Obrigatórias

```bash
# Database
DATABASE_URL=postgresql://user:password@host:5432/database

# Redis (Upstash)
UPSTASH_REDIS_URL=https://your-redis.upstash.io
UPSTASH_REDIS_TOKEN=your-redis-token

# Ou usando REST API
UPSTASH_REDIS_REST_URL=https://your-redis.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-redis-token
```

### Opcionais

```bash
# CORS
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

# Logging
LOG_LEVEL=info  # debug, info, warn, error
NODE_ENV=production

# Server
PORT=3003
HOST=0.0.0.0

# API Docs
API_BASE_URL=https://api.yourdomain.com

# Webhooks (opcional)
WEBHOOK_URL=https://your-webhook-endpoint.com/webhook
QSTASH_URL=https://qstash.upstash.io/v2/publish
QSTASH_TOKEN=your-qstash-token

# Currency API (opcional, para APIs premium)
CURRENCY_API_KEY=your-api-key
```

## Build

### Build Local

```bash
bun run build
```

Isso gera os arquivos em `dist/`.

### Build para Produção

O build do Bun otimiza automaticamente o código. Para produção:

```bash
NODE_ENV=production bun run build
```

## Deploy em Diferentes Plataformas

### Vercel (Serverless)

1. **Instalar Vercel CLI:**

```bash
npm i -g vercel
```

2. **Criar `vercel.json`:**

```json
{
  "version": 2,
  "builds": [
    {
      "src": "src/index.ts",
      "use": "@vercel/node"
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "src/index.ts"
    }
  ],
  "env": {
    "BUN_VERSION": "latest"
  }
}
```

3. **Deploy:**

```bash
vercel
```

4. **Configurar variáveis de ambiente:**

```bash
vercel env add DATABASE_URL
vercel env add UPSTASH_REDIS_URL
# ... outras variáveis
```

**Nota:** Vercel pode não suportar Bun nativamente. Considere usar Node.js ou Cloudflare Workers.

### Cloudflare Workers

1. **Instalar Wrangler:**

```bash
npm i -g wrangler
```

2. **Criar `wrangler.toml`:**

```toml
name = "hono-flash"
main = "src/index.ts"
compatibility_date = "2024-01-15"

[env.production]
vars = { NODE_ENV = "production" }
```

3. **Deploy:**

```bash
wrangler publish
```

4. **Configurar secrets:**

```bash
wrangler secret put DATABASE_URL
wrangler secret put UPSTASH_REDIS_URL
```

**Nota:** Cloudflare Workers tem algumas limitações. Verifique compatibilidade.

### Railway

1. **Conectar repositório:**

   - Acesse [Railway](https://railway.app/)
   - New Project → Deploy from GitHub

2. **Configurar build:**

   - Build Command: `bun install && bun run build`
   - Start Command: `bun dist/index.js`

3. **Variáveis de ambiente:**

   - Adicione todas as variáveis na dashboard

4. **Deploy automático:**
   - Railway faz deploy automático a cada push

### Fly.io

1. **Instalar Fly CLI:**

```bash
curl -L https://fly.io/install.sh | sh
```

2. **Login:**

```bash
fly auth login
```

3. **Criar app:**

```bash
fly launch
```

4. **Criar `fly.toml`:**

```toml
app = "hono-flash"
primary_region = "gru"  # São Paulo

[build]
  builder = "paketobuildpacks/builder:base"

[env]
  PORT = "8080"
  NODE_ENV = "production"

[[services]]
  internal_port = 8080
  protocol = "tcp"
  [[services.ports]]
    port = 80
    handlers = ["http"]
  [[services.ports]]
    port = 443
    handlers = ["tls", "http"]
```

5. **Configurar secrets:**

```bash
fly secrets set DATABASE_URL=...
fly secrets set UPSTASH_REDIS_URL=...
```

6. **Deploy:**

```bash
fly deploy
```

### Render

1. **Criar novo Web Service:**

   - Acesse [Render Dashboard](https://dashboard.render.com/)
   - New → Web Service

2. **Configurar:**

   - Build Command: `bun install && bun run build`
   - Start Command: `bun dist/index.js`
   - Environment: `Node`

3. **Variáveis de ambiente:**

   - Adicione na seção Environment

4. **Deploy:**
   - Render faz deploy automático

### Docker

1. **Criar `Dockerfile`:**

```dockerfile
FROM oven/bun:latest

WORKDIR /app

# Copiar arquivos
COPY package.json bun.lockb ./
COPY . .

# Instalar dependências
RUN bun install

# Build
RUN bun run build

# Expor porta
EXPOSE 3003

# Start
CMD ["bun", "dist/index.js"]
```

2. **Criar `.dockerignore`:**

```
node_modules
dist
.env
.git
```

3. **Build e run:**

```bash
docker build -t hono-flash .
docker run -p 3003:3003 --env-file .env hono-flash
```

### Docker Compose

1. **Criar `docker-compose.yml`:**

```yaml
version: "3.8"

services:
  api:
    build: .
    ports:
      - "3003:3003"
    environment:
      - DATABASE_URL=${DATABASE_URL}
      - UPSTASH_REDIS_URL=${UPSTASH_REDIS_URL}
      - UPSTASH_REDIS_TOKEN=${UPSTASH_REDIS_TOKEN}
    env_file:
      - .env
    restart: unless-stopped
```

2. **Deploy:**

```bash
docker-compose up -d
```

## Configuração de Produção

### Logging

Configure logging apropriado para produção:

```bash
LOG_LEVEL=info  # Não use 'debug' em produção
```

### CORS

Configure CORS corretamente:

```bash
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
```

**Nunca use `*` em produção!**

### Health Check

Configure monitoramento do endpoint `/health`:

- Uptime monitoring (UptimeRobot, Pingdom)
- Alertas quando status != "ok"
- Monitorar response time

### Database

1. **Connection Pooling:**

   - Neon já fornece connection pooling
   - Configure pool size se necessário

2. **Backups:**

   - Neon faz backups automáticos
   - Configure point-in-time recovery se necessário

3. **Migrations:**
   - Execute migrations antes do deploy:
   ```bash
   bun run db:migrate
   ```

### Redis

1. **Configuração:**

   - Use Upstash Redis (serverless)
   - Configure TTL apropriado para cache

2. **Monitoramento:**
   - Monitore uso de memória
   - Configure alertas

## Monitoramento

### Métricas Recomendadas

1. **Request Metrics:**

   - Total de requisições
   - Taxa de erro (4xx, 5xx)
   - Latência (p50, p95, p99)
   - Throughput (req/s)

2. **System Metrics:**

   - CPU usage
   - Memory usage
   - Database connections
   - Cache hit rate

3. **Business Metrics:**
   - Leads criados
   - Conversões de moeda
   - Geolocalizações

### Ferramentas Recomendadas

- **Logging:** Datadog, LogRocket, Sentry
- **APM:** New Relic, Datadog APM
- **Uptime:** UptimeRobot, Pingdom
- **Errors:** Sentry, Rollbar

## Performance

### Otimizações de Produção

1. **Enable Compression:**

   - Já habilitado por padrão
   - Verifica `Accept-Encoding` header

2. **Cache Headers:**

   - Já configurado por endpoint
   - Ajuste TTL conforme necessário

3. **Database Indexes:**

   - Já criados nas migrations
   - Monitore slow queries

4. **Connection Pooling:**
   - Neon gerencia automaticamente
   - Ajuste se necessário

### Load Testing

Teste a API antes de ir para produção:

```bash
# Usando k6
k6 run load-test.js

# Usando Apache Bench
ab -n 1000 -c 10 https://api.example.com/health
```

## Segurança

### Checklist de Segurança

- [ ] CORS configurado corretamente (não usar `*`)
- [ ] Rate limiting habilitado
- [ ] Body size limits configurados
- [ ] Variáveis sensíveis em secrets (não em código)
- [ ] HTTPS habilitado
- [ ] Headers de segurança configurados
- [ ] Logs não contêm dados sensíveis
- [ ] Database credentials seguros

### Headers de Segurança

Adicione headers de segurança (se necessário):

```typescript
// Em src/index.ts
.use("*", async (c, next) => {
  await next();
  c.header("X-Content-Type-Options", "nosniff");
  c.header("X-Frame-Options", "DENY");
  c.header("X-XSS-Protection", "1; mode=block");
});
```

## Rollback

### Estratégia de Rollback

1. **Versionamento:**

   - Use tags Git para versionamento
   - Mantenha versões anteriores deployadas

2. **Database Migrations:**

   - Sempre crie migrations reversíveis
   - Teste rollback em staging primeiro

3. **Feature Flags:**
   - Use feature flags para features novas
   - Permite rollback sem redeploy

## Troubleshooting

### Problemas Comuns

**Erro de conexão com database:**

- Verifique `DATABASE_URL`
- Verifique firewall/whitelist
- Teste conexão localmente

**Erro de conexão com Redis:**

- Verifique `UPSTASH_REDIS_URL` e `UPSTASH_REDIS_TOKEN`
- Redis é opcional em dev (usa mock)

**Rate limit muito baixo:**

- Ajuste limites em `src/middleware/rateLimit.ts`
- Configure Redis para rate limiting funcionar

**Build falha:**

- Verifique versão do Bun
- Limpe cache: `rm -rf node_modules bun.lockb && bun install`

Veja [Troubleshooting Guide](./TROUBLESHOOTING.md) para mais detalhes.

## CI/CD

### GitHub Actions

Exemplo de workflow:

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: oven-sh/setup-bun@v1
      - run: bun install
      - run: bun run build
      - run: bun run db:migrate
      - run: bun test
      # Deploy steps...
```

## Próximos Passos

- [Architecture](./ARCHITECTURE.md) - Entender a arquitetura
- [API Reference](./API.md) - Documentação da API
- [Troubleshooting](./TROUBLESHOOTING.md) - Solução de problemas
