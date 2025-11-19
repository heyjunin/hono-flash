# Guia de Desenvolvimento

Este guia cobre como desenvolver e estender o **Hono Flash** - boilerplate para microserviços usando Hono.

## Setup do Ambiente

### Pré-requisitos

1. **Instalar Bun:**
```bash
curl -fsSL https://bun.sh/install | bash
```

2. **Instalar dependências:**
```bash
bun install
```

3. **Configurar variáveis de ambiente:**
```bash
cp .env.example .env
# Edite .env com suas credenciais
```

### Estrutura de Código

O projeto segue uma estrutura modular:

```
src/
├── routes/      # Handlers HTTP (thin layer)
├── services/    # Business logic (thick layer)
├── db/         # Database schema e migrations
├── middleware/ # Middlewares customizados
├── utils/      # Utilitários reutilizáveis
└── types/      # TypeScript types compartilhados
```

## Adicionando uma Nova Rota

### Passo 1: Criar arquivo de rota

Crie `src/routes/nome-da-rota.ts`:

```typescript
import { Hono } from "hono";
import { nomeDaRotaService } from "../services/nome-da-rota.service";
import { nomeDaRotaSchema } from "../utils/validation";

export const nomeDaRotaRoutes = new Hono()
  .get("/", async (c) => {
    const result = await nomeDaRotaService.list();
    return c.json(result);
  })
  .post("/", async (c) => {
    const body = await c.req.json();
    const validated = nomeDaRotaSchema.parse(body);
    const result = await nomeDaRotaService.create(validated);
    return c.json(result, 201);
  });

export type NomeDaRotaRoutesType = typeof nomeDaRotaRoutes;
```

### Passo 2: Criar schema de validação

Em `src/utils/validation.ts`:

```typescript
export const nomeDaRotaSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
});

export type NomeDaRotaInput = z.infer<typeof nomeDaRotaSchema>;
```

### Passo 3: Criar service

Crie `src/services/nome-da-rota.service.ts`:

```typescript
import { db } from "../db/client";
import { logger } from "../utils/logger";
import type { NomeDaRotaInput } from "../utils/validation";

export class NomeDaRotaService {
  async list() {
    // Lógica de listagem
  }

  async create(data: NomeDaRotaInput) {
    // Lógica de criação
    logger.info({ data }, "Creating resource");
    // ...
  }
}

export const nomeDaRotaService = new NomeDaRotaService();
```

### Passo 4: Registrar rota

Em `src/index.ts`:

```typescript
import { nomeDaRotaRoutes } from "./routes/nome-da-rota";

// Adicione antes do error handler
.route("/api/v1/nome-da-rota", nomeDaRotaRoutes)
```

### Passo 5: Adicionar testes

Crie `tests/e2e/nome-da-rota.test.ts`:

```typescript
import { describe, it, expect } from 'bun:test';
import { testClient } from 'hono/testing';
import app from '../../src/index';

describe('NomeDaRota API', () => {
  const client = testClient(app);

  it('should list resources', async () => {
    const res = await client.api.v1['nome-da-rota'].$get();
    expect(res.status).toBe(200);
  });
});
```

## Adicionando um Novo Service

### Estrutura do Service

```typescript
import { db } from "../db/client";
import { logger } from "../utils/logger";
import { retryWithBackoff } from "../utils/retry";
import { fetchWithTimeout } from "../utils/timeout";

export class MeuService {
  /**
   * Método privado para validação interna
   */
  private async validateSomething(data: unknown): Promise<void> {
    // Validação privada
  }

  /**
   * Método público exposto
   */
  async doSomething(data: InputType): Promise<OutputType> {
    // Validação
    await this.validateSomething(data);

    // Logging
    logger.info({ data }, "Doing something");

    // Lógica de negócio
    // ...

    return result;
  }
}

// Export singleton
export const meuService = new MeuService();
```

### Boas Práticas

1. **Use métodos privados** para validação e helpers
2. **Sempre logue** operações importantes
3. **Use retry e timeout** para APIs externas
4. **Implemente cache** quando apropriado
5. **Trate erros** com `AppError` quando necessário

## Criando um Middleware Customizado

### Estrutura Básica

```typescript
import type { Context, Next } from 'hono';
import type { AppVariables } from '../types';

export async function meuMiddleware(
  c: Context<{ Variables: AppVariables }>,
  next: Next
) {
  // Antes do handler
  const start = Date.now();

  await next();

  // Depois do handler
  const duration = Date.now() - start;
  c.header('X-Custom-Header', duration.toString());
}
```

### Factory Function (com parâmetros)

```typescript
export function meuMiddlewareFactory(options: { max: number }) {
  return async (c: Context, next: Next) => {
    // Usa options.max
    await next();
  };
}

// Uso:
.use("*", meuMiddlewareFactory({ max: 100 }))
```

### Exemplo: Logging Middleware

```typescript
export async function loggingMiddleware(c: Context, next: Next) {
  const start = Date.now();
  const requestId = c.get('requestId') || 'unknown';

  logger.info({
    requestId,
    method: c.req.method,
    path: c.req.path,
  }, 'Request started');

  await next();

  const duration = Date.now() - start;
  logger.info({
    requestId,
    duration: `${duration}ms`,
    status: c.res.status,
  }, 'Request completed');
}
```

## Validação com Zod

### Schema Básico

```typescript
import { z } from 'zod';
import { sanitizeEmail } from './sanitize';

export const meuSchema = z.object({
  email: z.string().email().transform(sanitizeEmail),
  age: z.number().min(18).max(120),
  tags: z.array(z.string()).optional(),
});
```

### Schema com Query Params

```typescript
export const querySchema = z.object({
  limit: z.coerce.number().min(1).max(1000).default(100),
  offset: z.coerce.number().min(0).default(0),
  sortBy: z.enum(['name', 'date']).default('date'),
});
```

### Validação em Rotas

```typescript
.post("/", async (c) => {
  const body = await c.req.json();
  const validated = meuSchema.parse(body); // Lança ZodError se inválido
  
  // validated está type-safe aqui
  const result = await service.create(validated);
  return c.json(result);
})
```

## Trabalhando com Database

### Query Simples

```typescript
import { db } from "../db/client";
import { users } from "../db/schema";
import { eq } from "drizzle-orm";

const user = await db.query.users.findFirst({
  where: eq(users.email, email),
});
```

### Query com Relações

```typescript
const user = await db.query.users.findFirst({
  where: eq(users.id, userId),
  with: {
    profile: true,
    posts: {
      limit: 10,
    },
  },
});
```

### Insert

```typescript
const [newUser] = await db.insert(users).values({
  email: "user@example.com",
  name: "John Doe",
}).returning();
```

### Update

```typescript
await db.update(users)
  .set({ name: "Jane Doe" })
  .where(eq(users.id, userId));
```

### Transações

```typescript
await db.transaction(async (tx) => {
  await tx.insert(users).values({ ... });
  await tx.insert(posts).values({ ... });
});
```

## Cache com Redis

### Cache Simples

```typescript
import { redis } from "../cache/redis";

// Get
const cached = await redis.get<string>("key");

// Set com TTL
await redis.set("key", "value", { ex: 3600 }); // 1 hora

// Delete
await redis.del("key");
```

### Cache de Objetos

```typescript
// Set
await redis.set("user:123", JSON.stringify(user), { ex: 3600 });

// Get
const cached = await redis.get<string>("user:123");
const user = cached ? JSON.parse(cached) : null;
```

## Chamadas a APIs Externas

### Com Retry e Timeout

```typescript
import { fetchWithTimeout } from "../utils/timeout";
import { retryWithBackoff } from "../utils/retry";

const response = await retryWithBackoff(
  () => fetchWithTimeout("https://api.example.com/data", 5000),
  3 // 3 tentativas
);

const data = await response.json();
```

### Tratamento de Erros

```typescript
try {
  const data = await fetchExternalAPI();
  return data;
} catch (error) {
  logger.error({ error }, "External API failed");
  throw new AppError(
    "Failed to fetch data",
    502,
    ErrorCode.EXTERNAL_API_ERROR
  );
}
```

## Logging

### Structured Logging

```typescript
import { logger } from "../utils/logger";

// Info
logger.info({ userId, action: "login" }, "User logged in");

// Error
logger.error({ error, userId }, "Failed to process");

// Debug
logger.debug({ data }, "Processing data");

// Warn
logger.warn({ userId }, "Suspicious activity detected");
```

### Boas Práticas

1. **Sempre inclua contexto** (requestId, userId, etc.)
2. **Use structured logging** (objetos, não strings)
3. **Não logue dados sensíveis** (senhas, tokens)
4. **Use níveis apropriados** (debug, info, warn, error)

## Tratamento de Erros

### AppError Customizado

```typescript
import { AppError } from "../utils/errors";
import { ErrorCode } from "../utils/errorCodes";

throw new AppError(
  "Resource not found",
  404,
  ErrorCode.NOT_FOUND
);
```

### HTTPException

```typescript
import { HTTPException } from "hono/http-exception";

throw new HTTPException(400, {
  message: "Invalid input",
  cause: { field: "email", reason: "Invalid format" },
});
```

### Error Handler Global

O error handler em `src/index.ts` já trata:
- ZodError → 400 com detalhes
- AppError → Status code customizado
- HTTPException → Mantém status
- Erros genéricos → 500

## Testes

### Teste E2E Básico

```typescript
import { describe, it, expect } from 'bun:test';
import { testClient } from 'hono/testing';
import app from '../../src/index';

describe('My API', () => {
  const client = testClient(app);

  it('should return 200', async () => {
    const res = await client.api.v1.myendpoint.$get();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty('success');
  });
});
```

### Teste com Body

```typescript
it('should create resource', async () => {
  const res = await client.api.v1.resources.$post({
    json: {
      name: "Test",
      email: "test@example.com",
    },
  });
  
  expect(res.status).toBe(201);
});
```

### Teste com Query Params

```typescript
it('should filter resources', async () => {
  const res = await client.api.v1.resources.$get({
    query: {
      limit: "10",
      offset: "0",
    },
  });
  
  expect(res.status).toBe(200);
});
```

## Debugging

### Logs em Desenvolvimento

```bash
LOG_LEVEL=debug bun run dev
```

### Request ID Tracking

Cada requisição tem um `X-Request-ID` header. Use para rastrear logs:

```bash
# Buscar logs de uma requisição específica
grep "requestId:abc123" logs.txt
```

### Database Queries

Ative query logging no Drizzle:

```typescript
// src/db/client.ts
const db = drizzle(sqlClient, {
  logger: process.env.NODE_ENV === 'development',
});
```

## Checklist para Novas Features

- [ ] Criar schema de validação (Zod)
- [ ] Criar service com lógica de negócio
- [ ] Criar rota com handler inline
- [ ] Registrar rota no index.ts
- [ ] Adicionar testes E2E
- [ ] Adicionar logging apropriado
- [ ] Implementar cache (se aplicável)
- [ ] Adicionar rate limiting (se necessário)
- [ ] Documentar endpoint na API.md
- [ ] Exportar tipo para RPC

## Próximos Passos

- [API Reference](./API.md) - Documentação completa da API
- [Examples](./EXAMPLES.md) - Exemplos práticos
- [Architecture](./ARCHITECTURE.md) - Entender a arquitetura

