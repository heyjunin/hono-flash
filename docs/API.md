# API Reference

Documentação completa da API do **Hono Flash**.

## Base URL

```
http://localhost:3003  # Desenvolvimento
https://api.example.com # Produção
```

## Versionamento

A API usa versionamento via path:
- `/api/v1/*` - Versão atual (recomendado)
- `/api/*` - Versão legada (compatibilidade)

Todas as respostas incluem o header `X-API-Version: v1`.

## Autenticação

Atualmente a API não requer autenticação. Para adicionar autenticação, veja [Development Guide](./DEVELOPMENT.md).

## Rate Limiting

Rate limiting é aplicado por endpoint:

- **Currency:** 100 req/min
- **Geo:** 200 req/min
- **Leads:** 50 req/min
- **Stats:** 1000 req/min

Headers de rate limit:
- `X-RateLimit-Limit` - Limite total
- `X-RateLimit-Remaining` - Requisições restantes
- `X-RateLimit-Reset` - Timestamp de reset

Resposta quando excedido:
```json
{
  "error": "Too many requests. Please try again later.",
  "code": "RATE_LIMIT_EXCEEDED"
}
```

## Headers Comuns

### Request Headers

- `Content-Type: application/json` - Para POST/PUT
- `Idempotency-Key: <key>` - Para operações POST (opcional)
- `If-None-Match: <etag>` - Para conditional GET (opcional)

### Response Headers

- `X-Request-ID` - ID único da requisição
- `X-API-Version` - Versão da API
- `X-RateLimit-*` - Informações de rate limit
- `Cache-Control` - Diretivas de cache
- `ETag` - Para conditional requests
- `Content-Encoding: gzip` - Se comprimido

## Códigos de Status

- `200` - Sucesso
- `201` - Criado com sucesso
- `304` - Not Modified (ETag)
- `400` - Bad Request (validação)
- `404` - Not Found
- `409` - Conflict (duplicado)
- `413` - Payload Too Large
- `429` - Too Many Requests
- `500` - Internal Server Error
- `503` - Service Unavailable (health check)

## Formato de Erro

Todos os erros seguem este formato:

```json
{
  "error": "Error message",
  "code": "ERROR_CODE",
  "errors": ["field1: message1", "field2: message2"],
  "details": { ... }
}
```

## Endpoints

### Currency

#### POST /api/v1/currency/convert

Converte valores entre moedas com cache e detecção automática.

**Request Body:**
```json
{
  "amount": 100,
  "fromCurrency": "BRL",
  "toCurrency": "USD",  // opcional, detecta automaticamente
  "productId": "g1-on"  // opcional
}
```

**Response 200:**
```json
{
  "original": {
    "amount": 100,
    "currency": "BRL"
  },
  "converted": {
    "amount": 19.30,
    "currency": "USD"
  },
  "rate": 0.193,
  "timestamp": "2024-01-15T10:30:00Z"
}
```

**Erros:**
- `400` - Validação falhou
- `400` - Moeda não encontrada (`CURRENCY_NOT_FOUND`)
- `429` - Rate limit excedido

**Cache:** 5 minutos

**Rate Limit:** 100 req/min

---

### Geolocation

#### GET /api/v1/geo

Detecta geolocalização do usuário baseado no IP.

**Response 200:**
```json
{
  "country": {
    "code": "BR",
    "name": "Brazil"
  },
  "currency": {
    "code": "BRL",
    "symbol": "R$"
  },
  "state": {
    "code": "SP",
    "name": "São Paulo"
  },
  "city": {
    "name": "São Paulo"
  }
}
```

**Response 404:**
```json
{
  "error": "Could not detect location"
}
```

**Cache:** 1 hora (por IP)

**Rate Limit:** 200 req/min

**ETag:** Suportado

---

### Leads

#### POST /api/v1/leads

Cria um novo lead com geolocalização e conversão de preço automática.

**Request Body:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "+5511999999999",  // opcional
  "productId": "g1-on",        // opcional
  "source": "https://example.com/promo",  // opcional
  "metadata": {               // opcional
    "originalPrice": 44,
    "campaign": "summer-2024"
  }
}
```

**Headers:**
- `Idempotency-Key: <key>` - Opcional, previne duplicação (24h)

**Response 201:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "success": true,
  "message": "Lead created successfully"
}
```

**Erros:**
- `400` - Validação falhou
- `409` - Lead duplicado (`DUPLICATE_LEAD`)
- `413` - Body muito grande
- `429` - Rate limit excedido

**Rate Limit:** 50 req/min

**Body Size Limit:** 1MB

**Idempotency:** Suportado (24h)

#### POST /api/v1/leads/batch

Cria múltiplos leads em uma única requisição.

**Request Body:**
```json
{
  "leads": [
    {
      "name": "John Doe",
      "email": "john@example.com"
    },
    {
      "name": "Jane Doe",
      "email": "jane@example.com"
    }
  ]
}
```

**Response 201:**
```json
{
  "results": [
    {
      "success": true,
      "lead": {
        "id": "uuid",
        "success": true
      }
    },
    {
      "success": false,
      "error": "Validation error message"
    }
  ]
}
```

**Limites:**
- Máximo 100 leads por batch
- Body size limit: 1MB

#### GET /api/v1/leads

Lista leads com filtros, ordenação e paginação.

**Query Parameters:**
- `limit` (number, default: 100, max: 1000) - Itens por página
- `offset` (number, default: 0) - Offset para paginação
- `countryCode` (string, 2 chars) - Filtrar por país (ISO 3166-1)
- `productId` (string, max: 100) - Filtrar por produto
- `email` (string, email) - Filtrar por email
- `dateFrom` (string, ISO 8601) - Filtrar desde data
- `dateTo` (string, ISO 8601) - Filtrar até data
- `sortBy` (enum: `createdAt`, `email`, `name`, default: `createdAt`)
- `sortOrder` (enum: `asc`, `desc`, default: `desc`)

**Response 200:**
```json
{
  "leads": [
    {
      "id": "uuid",
      "name": "John Doe",
      "email": "john@example.com",
      "phone": "+5511999999999",
      "productId": "g1-on",
      "source": "https://example.com",
      "country": {
        "code": "BR",
        "name": "Brazil"
      },
      "currency": {
        "code": "BRL",
        "symbol": "R$"
      },
      "originalPrice": "44.00",
      "convertedPrice": "8.50",
      "createdAt": "2024-01-15T10:30:00Z"
    }
  ],
  "pagination": {
    "total": 150,
    "page": 1,
    "perPage": 100,
    "totalPages": 2,
    "hasNext": true,
    "hasPrev": false
  }
}
```

**Exemplos:**

```bash
# Listar primeiros 10 leads
GET /api/v1/leads?limit=10&offset=0

# Filtrar por país
GET /api/v1/leads?countryCode=BR

# Filtrar por produto e ordenar por email
GET /api/v1/leads?productId=g1-on&sortBy=email&sortOrder=asc

# Filtrar por período
GET /api/v1/leads?dateFrom=2024-01-01T00:00:00Z&dateTo=2024-01-31T23:59:59Z
```

**Rate Limit:** 50 req/min

---

### Statistics

#### GET /api/v1/stats

Obtém estatísticas do sistema.

**Query Parameters:**
- `hours` (number, default: 24, min: 1, max: 720) - Período em horas

**Response 200:**
```json
{
  "period": "24h",
  "leads": {
    "total": 150,
    "byCountry": [
      {
        "country": "Brazil",
        "count": 100
      },
      {
        "country": "United States",
        "count": 50
      }
    ],
    "byProduct": [
      {
        "productId": "g1-on",
        "count": 80
      },
      {
        "productId": "blackbox",
        "count": 70
      }
    ]
  },
  "currency": {
    "mostConverted": [
      {
        "base": "BRL",
        "target": "USD",
        "count": 200
      },
      {
        "base": "EUR",
        "target": "USD",
        "count": 150
      }
    ]
  }
}
```

**Cache:** 1 minuto

**ETag:** Suportado

**Rate Limit:** 1000 req/min

---

### Health Check

#### GET /health

Verifica saúde do serviço e dependências.

**Response 200 (OK):**
```json
{
  "status": "ok",
  "timestamp": "2024-01-15T10:30:00Z",
  "services": {
    "database": {
      "status": "ok",
      "responseTime": "5ms"
    },
    "cache": {
      "status": "ok",
      "responseTime": "2ms"
    }
  },
  "version": "1.0.0",
  "uptime": 3600
}
```

**Response 503 (Degraded):**
```json
{
  "status": "degraded",
  "timestamp": "2024-01-15T10:30:00Z",
  "services": {
    "database": {
      "status": "ok"
    },
    "cache": {
      "status": "error",
      "error": "Connection timeout"
    }
  }
}
```

---

### Documentation

#### GET /docs

Interface Swagger UI para explorar a API.

#### GET /openapi.json

Schema OpenAPI 3.0 em JSON.

---

### Test Page

#### GET /test

Página HTML interativa para testar a API usando RPC Client.

Inclui formulários para testar todos os endpoints com type-safety.

---

## Idempotency Keys

Para operações POST, você pode usar o header `Idempotency-Key` para garantir que requisições duplicadas retornem a mesma resposta.

**Exemplo:**
```bash
curl -X POST https://api.example.com/api/v1/leads \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: unique-key-123" \
  -d '{"name": "John", "email": "john@example.com"}'
```

Se a mesma key for usada novamente dentro de 24 horas, a resposta cached será retornada.

## Conditional Requests (ETag)

Para endpoints GET que suportam ETag (`/api/v1/geo`, `/api/v1/stats`):

**Primeira requisição:**
```bash
GET /api/v1/geo
# Response: 200 OK
# ETag: W/"abc123..."
```

**Requisição condicional:**
```bash
GET /api/v1/geo
If-None-Match: W/"abc123..."
# Response: 304 Not Modified (se não mudou)
```

## Paginação

Todos os endpoints de listagem usam offset-based pagination:

```json
{
  "data": [...],
  "pagination": {
    "total": 1000,
    "page": 1,        // Calculado: floor(offset / limit) + 1
    "perPage": 100,   // limit
    "totalPages": 10, // Calculado: ceil(total / limit)
    "hasNext": true,
    "hasPrev": false
  }
}
```

## Filtros e Ordenação

Endpoints que suportam filtros:
- `GET /api/v1/leads` - Filtros: countryCode, productId, email, dateFrom, dateTo

Endpoints que suportam ordenação:
- `GET /api/v1/leads` - sortBy: createdAt, email, name | sortOrder: asc, desc

## Webhooks

Quando um lead é criado, um webhook é enviado assincronamente (se configurado):

**Payload:**
```json
{
  "event": "lead.created",
  "data": {
    "id": "uuid",
    "name": "John Doe",
    "email": "john@example.com",
    "productId": "g1-on",
    "createdAt": "2024-01-15T10:30:00Z"
  },
  "timestamp": "2024-01-15T10:30:00Z"
}
```

**Configuração:**
- `WEBHOOK_URL` - URL do webhook
- `QSTASH_URL` - URL do QStash (opcional)
- `QSTASH_TOKEN` - Token do QStash (opcional)

## Exemplos de Uso

### cURL

```bash
# Converter moeda
curl -X POST http://localhost:3003/api/v1/currency/convert \
  -H "Content-Type: application/json" \
  -d '{"amount": 100, "fromCurrency": "BRL", "toCurrency": "USD"}'

# Criar lead
curl -X POST http://localhost:3003/api/v1/leads \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: my-unique-key" \
  -d '{"name": "John Doe", "email": "john@example.com"}'

# Listar leads
curl "http://localhost:3003/api/v1/leads?limit=10&countryCode=BR"
```

### JavaScript (Fetch)

```javascript
// Converter moeda
const response = await fetch('http://localhost:3003/api/v1/currency/convert', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    amount: 100,
    fromCurrency: 'BRL',
    toCurrency: 'USD'
  })
});

const data = await response.json();
```

### Hono RPC Client (Type-Safe)

```typescript
import { hc } from 'hono/client';
import type { AppType } from './api';

const client = hc<AppType>('http://localhost:3003');

// Type-safe call
const res = await client.api.v1.currency.convert.$post({
  json: {
    amount: 100,
    fromCurrency: 'BRL',
    toCurrency: 'USD'
  }
});

const data = await res.json(); // Type-safe!
```

## Limites e Quotas

- **Body Size:** 1MB (leads), 10KB (currency)
- **Batch Size:** 100 itens máximo
- **Pagination:** 1000 itens máximo por página
- **Rate Limits:** Ver seção Rate Limiting acima

## Suporte

Para problemas ou dúvidas:
- Veja [Troubleshooting](./TROUBLESHOOTING.md)
- Consulte [Development Guide](./DEVELOPMENT.md)
- Acesse `/test` para testar a API interativamente

