# Hono Flash

> Um boilerplate completo e production-ready para microserviços usando Hono

[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue)](https://www.typescriptlang.org/)
[![Bun](https://img.shields.io/badge/Bun-Latest-000000)](https://bun.sh/)
[![Hono](https://img.shields.io/badge/Hono-4.10-FF6D5A)](https://hono.dev/)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)

Um boilerplate completo e production-ready para microserviços usando Hono, Drizzle ORM, PostgreSQL e Redis. Inclui todas as melhores práticas, middlewares essenciais, validação, logging profissional, testes E2E e documentação completa.

## ✨ Features

- 🚀 **Hono Framework** - Framework web ultra-rápido e type-safe
- 🗄️ **Drizzle ORM** - ORM moderno e type-safe para PostgreSQL
- 💾 **PostgreSQL (Neon)** - Banco de dados serverless
- ⚡ **Upstash Redis** - Cache e rate limiting
- 📧 **BullMQ** - Sistema de filas para processamento de emails
- ✅ **Zod Validation** - Validação de schemas type-safe
- 📝 **Pino Logging** - Logging estruturado profissional
- 🔒 **Rate Limiting** - Proteção contra abuso
- 🛡️ **Security** - Body size limits, idempotency keys, CORS
- 📊 **Metrics** - Métricas de requisições
- 🧪 **E2E Tests** - Testes end-to-end com Hono testClient
- 📚 **OpenAPI Docs** - Documentação Swagger automática
- 🎯 **RPC Client** - Type-safe client para integração
- 🔄 **Graceful Shutdown** - Shutdown gracioso do servidor
- 🌍 **Geolocation** - Detecção automática de localização
- 💱 **Currency Conversion** - Conversão de moedas com cache
- 📥 **Lead Capture** - Sistema completo de captura de leads
- 📈 **Statistics** - Estatísticas e analytics

## 🚀 Quick Start

### Pré-requisitos

- [Bun](https://bun.sh/) instalado (versão 1.0+)
- Conta no [Neon](https://neon.tech/) (PostgreSQL)
- Conta no [Upstash](https://upstash.com/) (Redis) - opcional para desenvolvimento

### Instalação

1. **Clone e instale dependências:**

```bash
git clone https://github.com/heyjunin/hono-flash.git
cd hono-flash
bun install
```

2. **Configure variáveis de ambiente:**

```bash
cp .env.example .env
# Edite .env com suas credenciais
```

3. **Execute migrations:**

```bash
bun run db:generate  # Gera migrations do schema
bun run db:migrate   # Aplica migrations
```

4. **Execute seeders (opcional):**

```bash
bun run db:seed      # Popula dados iniciais
```

5. **Inicie o servidor:**

```bash
bun run dev
```

O servidor estará rodando em `http://localhost:3003`

## 📖 Documentação

Documentação completa disponível em:

- **[Architecture](./docs/ARCHITECTURE.md)** - Arquitetura e padrões de design
- **[Development Guide](./docs/DEVELOPMENT.md)** - Guia de desenvolvimento
- **[API Reference](./docs/API.md)** - Documentação completa da API
- **[Deployment](./docs/DEPLOY.md)** - Guia de deploy
- **[Examples](./docs/EXAMPLES.md)** - Exemplos de uso
- **[Troubleshooting](./docs/TROUBLESHOOTING.md)** - Solução de problemas

## 🏗️ Stack Tecnológica

### Core

- **Hono 4.10** - Framework web ultra-rápido
- **Bun** - Runtime JavaScript/TypeScript
- **TypeScript 5.8** - Type safety

### Database & ORM

- **Drizzle ORM 0.29** - ORM type-safe
- **PostgreSQL (Neon)** - Banco de dados serverless
- **Drizzle Kit** - Migrations e schema management

### Cache & Queue

- **Upstash Redis** - Cache distribuído
- **Upstash Ratelimit** - Rate limiting
- **Upstash QStash** - Webhooks e filas

### Validation & Logging

- **Zod 3.22** - Schema validation
- **Pino 8.17** - Structured logging
- **Pino Pretty** - Logs formatados (dev)

### Testing

- **Bun Test** - Test runner nativo
- **Hono TestClient** - Type-safe testing

### Documentation

- **@hono/swagger-ui** - Swagger UI
- **@hono/zod-openapi** - OpenAPI integration

## 📁 Estrutura do Projeto

```
hono-flash/
├── src/
│   ├── index.ts              # App principal e configuração
│   ├── routes/               # Rotas da API
│   │   ├── currency.ts       # Conversão de moedas
│   │   ├── geo.ts            # Geolocalização
│   │   ├── leads.ts          # Captura de leads
│   │   ├── stats.ts          # Estatísticas
│   │   ├── docs.ts           # OpenAPI docs
│   │   └── test.ts           # Test page com RPC client
│   ├── services/             # Lógica de negócio
│   │   ├── currency.service.ts
│   │   ├── geo.service.ts
│   │   ├── leads.service.ts
│   │   ├── stats.service.ts
│   │   └── webhook.service.ts
│   ├── middleware/           # Middlewares customizados
│   │   ├── rateLimit.ts      # Rate limiting
│   │   ├── requestId.ts      # Request ID tracking
│   │   ├── compression.ts    # Gzip compression
│   │   ├── cache.ts          # Cache headers
│   │   ├── etag.ts           # ETag support
│   │   ├── idempotency.ts    # Idempotency keys
│   │   ├── bodySizeLimit.ts  # Body size limits
│   │   └── metrics.ts        # Request metrics
│   ├── db/                   # Database
│   │   ├── schema.ts         # Drizzle schema
│   │   ├── client.ts         # DB client
│   │   ├── migrate.ts        # Migration runner
│   │   └── seeders/          # Data seeders
│   ├── cache/                # Cache layer
│   │   └── redis.ts          # Redis client
│   ├── queue/                # Queue system
│   │   ├── email.queue.ts    # Email queue
│   │   └── redis-adapter.ts # Redis adapter for BullMQ
│   ├── workers/              # Background workers
│   │   ├── email.worker.ts   # Email worker logic
│   │   └── email.worker.standalone.ts  # Standalone worker entry point
│   ├── utils/                # Utilitários
│   │   ├── validation.ts     # Zod schemas
│   │   ├── errors.ts         # Error handling
│   │   ├── logger.ts         # Logger config
│   │   ├── health.ts         # Health check
│   │   ├── sanitize.ts       # Input sanitization
│   │   ├── timeout.ts        # Request timeout
│   │   └── retry.ts          # Retry logic
│   ├── types/                # TypeScript types
│   └── config/               # Configurações
│       └── env.ts            # Env validation
├── tests/                    # Testes
│   └── e2e/                  # E2E tests
├── docs/                     # Documentação
├── .cursorrules             # Cursor AI rules
└── package.json
```

## 🎯 API Endpoints

### Currency

- `POST /api/v1/currency/convert` - Converte valores entre moedas

### Geolocation

- `GET /api/v1/geo` - Detecta geolocalização do usuário

### Leads

- `POST /api/v1/leads` - Cria um novo lead
- `POST /api/v1/leads/batch` - Cria múltiplos leads
- `GET /api/v1/leads` - Lista leads (com filtros e paginação)

### Statistics

- `GET /api/v1/stats` - Estatísticas do sistema

### Health & Docs

- `GET /health` - Health check
- `GET /docs` - Swagger UI
- `GET /openapi.json` - OpenAPI schema
- `GET /test` - Test page com RPC client

📚 **[Ver documentação completa da API](./docs/API.md)**

## 🛠️ Scripts Disponíveis

```bash
# Desenvolvimento
bun run dev              # Inicia servidor em modo watch (alias para dev:api)
bun run dev:api          # Inicia apenas a API em modo watch
bun run dev:worker       # Inicia apenas o worker de emails em modo watch
bun run dev:all          # Inicia API e worker juntos (em background)

# Build
bun run build            # Build da API para produção
bun run build:worker     # Build do worker para produção
bun run start            # Inicia servidor de produção
bun run start:worker     # Inicia worker de produção

# Database
bun run db:generate      # Gera migrations do Drizzle
bun run db:migrate       # Aplica migrations
bun run db:seed          # Executa seeders
bun run db:enable-pgvector  # Habilita extensão pgvector no PostgreSQL

# Utilitários
bun run generate:jwt-secret  # Gera uma JWT_SECRET segura

# Testes
bun test                 # Executa todos os testes
bun test:e2e             # Executa apenas testes E2E
```

### 🔄 Worker de Emails

O worker de emails processa jobs da fila de forma independente da API. Para desenvolvimento:

**Opção 1: Terminais separados (recomendado)**
```bash
# Terminal 1: API
bun run dev:api

# Terminal 2: Worker
bun run dev:worker
```

**Opção 2: Script único (em background)**
```bash
bun run dev:all
```

**Produção:**
```bash
# Terminal 1: API
bun run start

# Terminal 2: Worker
bun run start:worker
```

## ⚙️ Variáveis de Ambiente

### Obrigatórias

- `DATABASE_URL` - Connection string do PostgreSQL (Neon)
- `UPSTASH_REDIS_URL` ou `UPSTASH_REDIS_REST_URL` - URL do Redis
- `UPSTASH_REDIS_TOKEN` ou `UPSTASH_REDIS_REST_TOKEN` - Token do Redis

### Opcionais

- `ALLOWED_ORIGINS` - Origens CORS (separadas por vírgula)
- `LOG_LEVEL` - Nível de log (debug, info, warn, error)
- `NODE_ENV` - Ambiente (development, production)
- `PORT` - Porta do servidor (default: 3003)
- `HOST` - Host do servidor (default: 0.0.0.0)
- `API_BASE_URL` - URL base para OpenAPI docs
- `WEBHOOK_URL` - URL para webhooks (opcional)
- `QSTASH_URL` - URL do QStash (opcional)
- `QSTASH_TOKEN` - Token do QStash (opcional)
- `CURRENCY_API_KEY` - API key para APIs premium (opcional)

📝 **[Ver todas as variáveis](./docs/DEPLOY.md#variáveis-de-ambiente)**

## 🧪 Testes

O projeto usa testes E2E com o `testClient` do Hono para garantir type-safety:

```bash
bun test
```

Os testes estão em `tests/e2e/` e cobrem todos os endpoints principais.

## 🚀 Deploy

O microserviço pode ser deployado em várias plataformas:

- **Vercel** (serverless)
- **Cloudflare Workers**
- **Railway**
- **Fly.io**
- **Render**
- Qualquer plataforma que suporte Node.js/Bun

📚 **[Ver guia completo de deploy](./docs/DEPLOY.md)**

## 🎓 Aprendendo

### Para começar

1. Leia o [Guia de Arquitetura](./docs/ARCHITECTURE.md)
2. Explore o [Guia de Desenvolvimento](./docs/DEVELOPMENT.md)
3. Veja [Exemplos de Uso](./docs/EXAMPLES.md)

### Adicionando novas features

1. Siga os padrões em [.cursorrules](.cursorrules)
2. Consulte o [Guia de Desenvolvimento](./docs/DEVELOPMENT.md)
3. Adicione testes E2E

## 📦 Repositório

- **GitHub:** [heyjunin/hono-flash](https://github.com/heyjunin/hono-flash)
- **Clone:** `git clone https://github.com/heyjunin/hono-flash.git`

## 🤝 Contribuindo

Este é um boilerplate, mas se você quiser melhorá-lo:

1. Siga os padrões definidos em `.cursorrules`
2. Adicione testes para novas features
3. Atualize a documentação
4. Mantenha type-safety em 100%

## 📄 Licença

MIT License - veja [LICENSE](LICENSE) para detalhes

## 🔗 Links Úteis

- [Hono Documentation](https://hono.dev/)
- [Drizzle ORM](https://orm.drizzle.team/)
- [Bun Documentation](https://bun.sh/docs)
- [Zod Documentation](https://zod.dev/)
- [Pino Documentation](https://getpino.io/)

## 💡 Features Avançadas

- ✅ **Rate Limiting** por endpoint
- ✅ **Request ID** tracking
- ✅ **Compression** (gzip)
- ✅ **Cache Headers** e ETags
- ✅ **Idempotency Keys** para POST
- ✅ **Body Size Limits**
- ✅ **Graceful Shutdown**
- ✅ **Health Check** com status de dependências
- ✅ **Structured Logging** com Pino
- ✅ **Error Handling** centralizado
- ✅ **API Versioning** (/api/v1/)
- ✅ **Pagination** e filtros
- ✅ **Batch Operations**
- ✅ **Webhooks** com QStash
- ✅ **Metrics** de requisições

---

**Feito com ❤️ usando Hono, Bun e TypeScript**
