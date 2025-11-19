# Arquitetura do Hono Flash

Este documento descreve a arquitetura, padrões de design e decisões técnicas do **Hono Flash** - um boilerplate completo para microserviços usando Hono.

## Visão Geral

O microservice segue uma arquitetura em camadas (layered architecture) com separação clara de responsabilidades:

```
┌─────────────────────────────────────────┐
│         HTTP Request                    │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│         Middleware Layer                 │
│  (CORS, Request ID, Compression, etc)   │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│         Route Layer                      │
│  (Handlers inline, Validation)           │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│         Service Layer                    │
│  (Business Logic, External APIs)         │
└──────────────┬──────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────┐
│         Data Layer                      │
│  (Database, Cache)                      │
└─────────────────────────────────────────┘
```

## Camadas da Aplicação

### 1. Route Layer (`src/routes/`)

**Responsabilidade:** Receber requisições HTTP, validar inputs e retornar respostas.

**Padrões:**

- Handlers inline (não controllers estilo RoR)
- Validação com Zod antes de processar
- Uso de `app.route()` para modularização
- Exportação de tipos para RPC

**Exemplo:**

```typescript
export const currencyRoutes = new Hono()
  .use("/convert", cacheHeadersMiddleware(300))
  .post("/convert", async (c) => {
    const body = await c.req.json();
    const validated = currencyConvertSchema.parse(body);
    const result = await currencyService.convert(...);
    return c.json(result);
  });

export type CurrencyRoutesType = typeof currencyRoutes;
```

### 2. Service Layer (`src/services/`)

**Responsabilidade:** Lógica de negócio, integração com APIs externas, orquestração.

**Padrões:**

- Classes com métodos privados/públicos
- Singleton pattern (export const service = new Service())
- Logging estruturado
- Retry e timeout para APIs externas
- Cache quando apropriado

**Exemplo:**

```typescript
export class CurrencyService {
  private async validateCurrencies(codes: string[]): Promise<void> {
    // Validação privada
  }

  async convert(amount: number, from: string, to: string) {
    // Lógica pública
  }
}

export const currencyService = new CurrencyService();
```

### 3. Data Layer (`src/db/`, `src/cache/`)

**Responsabilidade:** Acesso a dados, cache, persistência.

**Padrões:**

- Drizzle ORM para todas as queries
- Redis para cache e rate limiting
- Migrations versionadas
- Seeders estilo Laravel

## Middleware Pipeline

O middleware é executado na seguinte ordem:

1. **CORS** - Configuração de CORS
2. **Request ID** - Gera ID único para cada requisição
3. **Compression** - Comprime respostas > 1KB
4. **Logging & Metrics** - Registra requisições e métricas
5. **Rate Limiting** - Por endpoint (se aplicável)
6. **Route Handler** - Processa a requisição
7. **Error Handler** - Trata erros globalmente

## Error Handling

### Fluxo de Erros

```
Error ocorre
    │
    ▼
handleError() (src/utils/errors.ts)
    │
    ├─► ZodError → 400 com detalhes
    ├─► AppError → Status code customizado
    ├─► HTTPException → Mantém status
    └─► Error genérico → 500
    │
    ▼
Error Handler Global (src/index.ts)
    │
    ▼
Response JSON com código de erro
```

### Códigos de Erro

Todos os erros retornam um código padronizado (`ErrorCode` enum):

- `VALIDATION_ERROR` - Erro de validação
- `CURRENCY_NOT_FOUND` - Moeda não encontrada
- `DUPLICATE_LEAD` - Lead duplicado
- `RATE_LIMIT_EXCEEDED` - Rate limit excedido
- `REQUEST_TOO_LARGE` - Body muito grande
- `INTERNAL_SERVER_ERROR` - Erro interno

## Caching Strategy

### Currency Rates

- **TTL:** 1 hora
- **Key:** `currency_rate:{from}:{to}`
- **Fallback:** Database → External API

### Geolocation

- **TTL:** 24 horas
- **Key:** `geo:{ip}`
- **Fallback:** Cloudflare headers → ipapi.co

### Valid Currencies

- **TTL:** 24 horas
- **Key:** `valid_currencies`
- **Fallback:** Database query

## Database Schema

### Tabelas Principais

1. **countries** - Países (ISO 3166-1)
2. **currencies** - Moedas (ISO 4217)
3. **languages** - Idiomas (ISO 639-1)
4. **states** - Estados/Províncias
5. **cities** - Cidades
6. **currency_rates** - Cotações de moeda
7. **leads** - Leads capturados
8. **geo_requests** - Histórico de geolocalização

### Relacionamentos

```
countries
  ├─► states (1:N)
  └─► currencies (N:1 via defaultCurrencyId)

states
  └─► cities (1:N)

currencies
  ├─► currency_rates (base_currency_id)
  └─► currency_rates (target_currency_id)

leads
  ├─► countries (N:1)
  ├─► states (N:1)
  ├─► cities (N:1)
  └─► currencies (N:1)
```

### Índices

- `leads.email` - Para busca rápida
- `leads.created_at` - Para ordenação
- `currency_rates.fetched_at` - Para queries de stats
- `countries.code` - Unique index
- `currencies.code` - Unique index

## Padrões Hono

### Handlers Inline

✅ **Correto:**

```typescript
app.get("/users/:id", (c) => {
  const id = c.req.param("id"); // Type inference funciona
  return c.json({ id });
});
```

❌ **Incorreto:**

```typescript
const getUser = (c: Context) => {
  const id = c.req.param("id"); // Type inference NÃO funciona
};
app.get("/users/:id", getUser);
```

### Route Modularization

```typescript
// routes/users.ts
export const userRoutes = new Hono()
  .get("/", (c) => c.json("list users"))
  .post("/", (c) => c.json("create user"));

// index.ts
app.route("/api/users", userRoutes);
```

### RPC Types

```typescript
// routes/users.ts
export type UserRoutesType = typeof userRoutes;

// index.ts
export type AppType = typeof app;

// Client code
import type { AppType } from "./index";
import { hc } from "hono/client";

const client = hc<AppType>("http://localhost:3003");
```

## Decisões de Design

### Por que Hono?

- Ultra-rápido (Edge-first)
- Type-safe nativo
- Suporta múltiplos runtimes (Bun, Node, Cloudflare)
- RPC client integrado

### Por que Drizzle ORM?

- Type-safe queries
- SQL-like syntax
- Migrations versionadas
- Performance superior a outros ORMs

### Por que Bun?

- Runtime ultra-rápido
- TypeScript nativo
- Package manager integrado
- Compatível com Node.js

### Por que Upstash Redis?

- Serverless
- Global distribution
- Integração com rate limiting
- Free tier generoso

## Fluxo de Requisição Completo

```
1. Request HTTP chega
   │
2. CORS middleware valida origem
   │
3. Request ID middleware gera ID único
   │
4. Compression middleware prepara compressão
   │
5. Logging middleware inicia timer
   │
6. Rate limiting middleware verifica limites
   │
7. Route handler:
   ├─► Valida input com Zod
   ├─► Chama service layer
   │   ├─► Verifica cache (Redis)
   │   ├─► Query database (Drizzle)
   │   └─► Chama API externa (se necessário)
   └─► Retorna resposta
   │
8. Logging middleware registra métricas
   │
9. Compression middleware comprime resposta
   │
10. Response HTTP enviada
```

## Performance

### Otimizações Implementadas

1. **Cache agressivo** - Currency rates, geolocation, valid currencies
2. **Compression** - Gzip para respostas > 1KB
3. **ETags** - Conditional requests para GET
4. **Database indexes** - Queries otimizadas
5. **Connection pooling** - Neon PostgreSQL
6. **Lazy loading** - Services carregados sob demanda

### Métricas

- **Latência média:** < 50ms (com cache)
- **Throughput:** 1000+ req/s (depende do runtime)
- **Cache hit rate:** > 80% (currency rates)

## Segurança

### Implementações

1. **Rate Limiting** - Proteção contra DDoS
2. **Body Size Limits** - Prevenção de DoS
3. **Input Sanitization** - XSS prevention
4. **CORS** - Controle de origens
5. **Idempotency Keys** - Prevenção de duplicação
6. **Request ID** - Rastreabilidade

## Escalabilidade

### Horizontal Scaling

- Stateless design (sem sessões)
- Redis compartilhado para cache
- Database connection pooling
- Graceful shutdown

### Vertical Scaling

- Bun runtime otimizado
- Efficient memory usage
- Connection pooling
- Cache agressivo

## Observabilidade

### Logging

- Structured logging (Pino)
- Request ID em todos os logs
- User-Agent e IP logging
- Error tracking

### Metrics

- Endpoint metrics (count, duration)
- Status code distribution
- Rate limit hits
- Cache hit/miss rates

### Health Check

- Database connectivity
- Redis connectivity
- Uptime tracking
- Version info

## Próximos Passos

Para entender como desenvolver neste boilerplate, veja:

- [Development Guide](./DEVELOPMENT.md)
- [API Reference](./API.md)
- [Examples](./EXAMPLES.md)
