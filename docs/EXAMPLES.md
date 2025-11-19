# Exemplos de Uso

Exemplos práticos de como usar a API do **Hono Flash**.

## Usando o RPC Client (Type-Safe)

### Setup Básico

```typescript
import { hc } from "hono/client";
import type { AppType } from "./api"; // Exporte AppType do seu index.ts

const client = hc<AppType>("http://localhost:3003");
```

### Converter Moeda

```typescript
const res = await client.api.v1.currency.convert.$post({
  json: {
    amount: 100,
    fromCurrency: "BRL",
    toCurrency: "USD",
  },
});

if (res.ok) {
  const data = await res.json();
  console.log(`100 BRL = ${data.converted.amount} USD`);
  console.log(`Rate: ${data.rate}`);
}
```

### Detectar Geolocalização

```typescript
const res = await client.api.v1.geo.$get();
const location = await res.json();

console.log(`Country: ${location.country.name}`);
console.log(`Currency: ${location.currency.code} ${location.currency.symbol}`);
```

### Criar Lead

```typescript
const res = await client.api.v1.leads.$post({
  json: {
    name: "John Doe",
    email: "john@example.com",
    phone: "+5511999999999",
    productId: "g1-on",
    source: "https://example.com/promo",
    metadata: {
      campaign: "summer-2024",
      originalPrice: 44,
    },
  },
  header: {
    "Idempotency-Key": "unique-key-123", // Opcional
  },
});

if (res.ok) {
  const data = await res.json();
  console.log(`Lead criado: ${data.id}`);
}
```

### Criar Múltiplos Leads (Batch)

```typescript
const res = await client.api.v1.leads.batch.$post({
  json: {
    leads: [
      {
        name: "John Doe",
        email: "john@example.com",
        productId: "g1-on",
      },
      {
        name: "Jane Doe",
        email: "jane@example.com",
        productId: "blackbox",
      },
    ],
  },
});

const data = await res.json();
data.results.forEach((result, index) => {
  if (result.success) {
    console.log(`Lead ${index + 1} criado: ${result.lead?.id}`);
  } else {
    console.error(`Lead ${index + 1} falhou: ${result.error}`);
  }
});
```

### Listar Leads com Filtros

```typescript
// Listar leads do Brasil
const res = await client.api.v1.leads.$get({
  query: {
    countryCode: "BR",
    limit: "20",
    offset: "0",
    sortBy: "createdAt",
    sortOrder: "desc",
  },
});

const data = await res.json();
console.log(`Total: ${data.pagination.total}`);
console.log(`Leads:`, data.leads);
```

### Obter Estatísticas

```typescript
const res = await client.api.v1.stats.$get({
  query: {
    hours: "48", // Últimas 48 horas
  },
});

const stats = await res.json();
console.log(`Total de leads: ${stats.leads.total}`);
console.log(`Por país:`, stats.leads.byCountry);
console.log(`Por produto:`, stats.leads.byProduct);
```

## Integração com Frontend (Next.js)

### API Route Wrapper

```typescript
// lib/api.ts
import { hc } from "hono/client";
import type { AppType } from "../../../hono/src/index";

const client = hc<AppType>(process.env.NEXT_PUBLIC_API_URL!);

export const api = {
  currency: {
    convert: async (amount: number, from: string, to?: string) => {
      const res = await client.api.v1.currency.convert.$post({
        json: { amount, fromCurrency: from, toCurrency: to },
      });
      if (!res.ok) throw new Error("Conversion failed");
      return res.json();
    },
  },
  leads: {
    create: async (data: LeadInput) => {
      const res = await client.api.v1.leads.$post({
        json: data,
        header: {
          "Idempotency-Key": crypto.randomUUID(),
        },
      });
      if (!res.ok) throw new Error("Lead creation failed");
      return res.json();
    },
  },
};
```

### React Hook

```typescript
// hooks/useCurrency.ts
import { useState } from "react";
import { api } from "@/lib/api";

export function useCurrency() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const convert = async (amount: number, from: string, to?: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.currency.convert(amount, from, to);
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { convert, loading, error };
}
```

### Componente React

```tsx
// components/CurrencyConverter.tsx
"use client";

import { useState } from "react";
import { useCurrency } from "@/hooks/useCurrency";

export function CurrencyConverter() {
  const [amount, setAmount] = useState(100);
  const [from, setFrom] = useState("BRL");
  const [to, setTo] = useState("USD");
  const { convert, loading, error } = useCurrency();
  const [result, setResult] = useState(null);

  const handleConvert = async () => {
    try {
      const data = await convert(amount, from, to);
      setResult(data);
    } catch (err) {
      // Error já tratado no hook
    }
  };

  return (
    <div>
      <input
        type="number"
        value={amount}
        onChange={(e) => setAmount(Number(e.target.value))}
      />
      <select value={from} onChange={(e) => setFrom(e.target.value)}>
        <option value="BRL">BRL</option>
        <option value="USD">USD</option>
      </select>
      <select value={to} onChange={(e) => setTo(e.target.value)}>
        <option value="USD">USD</option>
        <option value="BRL">BRL</option>
      </select>
      <button onClick={handleConvert} disabled={loading}>
        {loading ? "Converting..." : "Convert"}
      </button>
      {result && (
        <div>
          <p>
            {result.original.amount} {result.original.currency}
          </p>
          <p>
            = {result.converted.amount} {result.converted.currency}
          </p>
          <p>Rate: {result.rate}</p>
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
```

## Integração com Formulário de Captura

### Formulário HTML Simples

```html
<form id="leadForm">
  <input type="text" id="name" placeholder="Nome" required />
  <input type="email" id="email" placeholder="Email" required />
  <input type="tel" id="phone" placeholder="Telefone" />
  <input type="hidden" id="productId" value="g1-on" />
  <button type="submit">Enviar</button>
</form>

<script type="module">
  import { hc } from "https://esm.sh/hono@4.10.6/client";

  const client = hc("https://api.example.com");
  const form = document.getElementById("leadForm");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const data = {
      name: document.getElementById("name").value,
      email: document.getElementById("email").value,
      phone: document.getElementById("phone").value,
      productId: document.getElementById("productId").value,
      source: window.location.href,
    };

    try {
      const res = await client.api.v1.leads.$post({
        json: data,
        header: {
          "Idempotency-Key": crypto.randomUUID(),
        },
      });

      if (res.ok) {
        alert("Lead criado com sucesso!");
        form.reset();
      } else {
        const error = await res.json();
        alert(`Erro: ${error.error}`);
      }
    } catch (error) {
      alert("Erro ao enviar formulário");
    }
  });
</script>
```

## Integração com Server Actions (Next.js App Router)

```typescript
// app/actions/leads.ts
"use server";

import { hc } from "hono/client";
import type { AppType } from "../../../hono/src/index";
import { revalidatePath } from "next/cache";

const client = hc<AppType>(process.env.API_URL!);

export async function createLead(formData: FormData) {
  const data = {
    name: formData.get("name") as string,
    email: formData.get("email") as string,
    phone: formData.get("phone") as string,
    productId: formData.get("productId") as string,
  };

  try {
    const res = await client.api.v1.leads.$post({
      json: data,
      header: {
        "Idempotency-Key": crypto.randomUUID(),
      },
    });

    if (!res.ok) {
      const error = await res.json();
      return { success: false, error: error.error };
    }

    const result = await res.json();
    revalidatePath("/leads");
    return { success: true, id: result.id };
  } catch (error) {
    return { success: false, error: "Failed to create lead" };
  }
}
```

## Tratamento de Erros

### Wrapper com Error Handling

```typescript
async function safeApiCall<T>(
  fn: () => Promise<Response>
): Promise<{ data?: T; error?: string }> {
  try {
    const res = await fn();

    if (!res.ok) {
      const error = await res.json();
      return { error: error.error || "Request failed" };
    }

    const data = await res.json();
    return { data };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

// Uso
const { data, error } = await safeApiCall(() =>
  client.api.v1.currency.convert.$post({
    json: { amount: 100, fromCurrency: "BRL", toCurrency: "USD" },
  })
);

if (error) {
  console.error(error);
} else {
  console.log(data);
}
```

## Cache com ETag

### Conditional Requests

```typescript
let etag: string | null = null;

async function getGeoWithCache() {
  const headers: Record<string, string> = {};
  if (etag) {
    headers["If-None-Match"] = etag;
  }

  const res = await client.api.v1.geo.$get({ header: headers });

  if (res.status === 304) {
    console.log("Using cached data");
    return null; // Não mudou
  }

  etag = res.headers.get("ETag");
  return res.json();
}
```

## Paginação

### Função Helper

```typescript
async function getAllLeads(client: ReturnType<typeof hc<AppType>>) {
  const allLeads = [];
  let offset = 0;
  const limit = 100;
  let hasMore = true;

  while (hasMore) {
    const res = await client.api.v1.leads.$get({
      query: { limit: limit.toString(), offset: offset.toString() },
    });

    const data = await res.json();
    allLeads.push(...data.leads);

    hasMore = data.pagination.hasNext;
    offset += limit;
  }

  return allLeads;
}
```

## Webhooks

### Receber Webhook

```typescript
// app/api/webhook/route.ts (Next.js)
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const signature = req.headers.get("Upstash-Signature");

  // Verificar assinatura (implementar validação)

  const payload = await req.json();

  if (payload.event === "lead.created") {
    // Processar lead criado
    console.log("New lead:", payload.data);

    // Enviar email, notificar, etc.
  }

  return NextResponse.json({ received: true });
}
```

## Testes

### Teste com RPC Client

```typescript
// tests/integration/api.test.ts
import { describe, it, expect } from "bun:test";
import { hc } from "hono/client";
import type { AppType } from "../../src/index";

const client = hc<AppType>("http://localhost:3003");

describe("API Integration", () => {
  it("should convert currency", async () => {
    const res = await client.api.v1.currency.convert.$post({
      json: {
        amount: 100,
        fromCurrency: "BRL",
        toCurrency: "USD",
      },
    });

    expect(res.ok).toBe(true);
    const data = await res.json();
    expect(data).toHaveProperty("converted");
    expect(data.converted.currency).toBe("USD");
  });
});
```

## Casos de Uso Comuns

### 1. E-commerce: Converter Preço

```typescript
async function getProductPrice(productId: string, userIP: string) {
  // Detecta localização
  const geoRes = await client.api.v1.geo.$get({
    header: { "X-Forwarded-For": userIP },
  });
  const location = await geoRes.json();

  // Converte preço
  const priceRes = await client.api.v1.currency.convert.$post({
    json: {
      amount: 100, // Preço em USD
      fromCurrency: "USD",
      toCurrency: location.currency.code,
    },
  });

  const conversion = await priceRes.json();
  return {
    original: conversion.original,
    converted: conversion.converted,
    currency: location.currency,
  };
}
```

### 2. Landing Page: Captura de Lead

```typescript
async function captureLead(formData: {
  name: string;
  email: string;
  phone?: string;
  productId: string;
}) {
  const res = await client.api.v1.leads.$post({
    json: {
      ...formData,
      source: window.location.href,
    },
    header: {
      "Idempotency-Key": `${formData.email}-${Date.now()}`,
    },
  });

  return res.json();
}
```

### 3. Dashboard: Analytics

```typescript
async function getDashboardData() {
  const [stats, leads] = await Promise.all([
    client.api.v1.stats.$get({ query: { hours: "168" } }), // 7 dias
    client.api.v1.leads.$get({
      query: { limit: "10", sortBy: "createdAt", sortOrder: "desc" },
    }),
  ]);

  return {
    stats: await stats.json(),
    recentLeads: (await leads.json()).leads,
  };
}
```

## Próximos Passos

- [API Reference](./API.md) - Documentação completa
- [Development Guide](./DEVELOPMENT.md) - Como desenvolver
- [Architecture](./ARCHITECTURE.md) - Entender a arquitetura
