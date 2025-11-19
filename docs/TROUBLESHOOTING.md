# Troubleshooting

Soluções para problemas comuns ao usar o **Hono Flash**.

## Problemas de Setup

### Erro: "Cannot find module 'hono'"

**Causa:** Dependências não instaladas.

**Solução:**
```bash
bun install
```

### Erro: "DATABASE_URL is not set"

**Causa:** Variável de ambiente não configurada.

**Solução:**
1. Copie `.env.example` para `.env`
2. Configure `DATABASE_URL` com sua connection string do Neon

### Erro: "Failed to connect to database"

**Causa:** Connection string incorreta ou database não acessível.

**Solução:**
1. Verifique a connection string no Neon dashboard
2. Verifique se o IP está whitelisted (se necessário)
3. Teste a conexão:
```bash
psql "your-database-url"
```

## Problemas de Database

### Erro: "relation does not exist"

**Causa:** Migrations não aplicadas.

**Solução:**
```bash
bun run db:migrate
```

### Erro: "duplicate key value violates unique constraint"

**Causa:** Tentando inserir valor duplicado em campo único.

**Solução:**
- Verifique se o valor já existe
- Use `ON CONFLICT` se apropriado
- Ou trate o erro graciosamente

### Migrations não funcionam

**Causa:** Schema desatualizado ou migrations corrompidas.

**Solução:**
```bash
# Regenerar migrations
bun run db:generate

# Aplicar novamente
bun run db:migrate
```

## Problemas de Redis

### Erro: "Redis connection failed"

**Causa:** Redis não configurado ou credenciais incorretas.

**Solução:**
1. Verifique `UPSTASH_REDIS_URL` e `UPSTASH_REDIS_TOKEN`
2. Em desenvolvimento, Redis é opcional (usa mock)
3. Verifique se a URL está correta no Upstash dashboard

### Rate limiting não funciona

**Causa:** Redis não disponível ou não configurado.

**Solução:**
- Rate limiting requer Redis
- Configure Redis ou o rate limiting será desabilitado
- Verifique logs: `Rate limit check failed, allowing request`

## Problemas de API

### Erro 400: "Validation error"

**Causa:** Input não passa na validação Zod.

**Solução:**
- Verifique o formato dos dados enviados
- Veja a resposta para detalhes: `errors` e `details`
- Consulte [API Reference](./API.md) para formatos corretos

**Exemplo de resposta:**
```json
{
  "error": "Validation error",
  "code": "VALIDATION_ERROR",
  "errors": [
    "email: Invalid email",
    "amount: Expected number, received string"
  ]
}
```

### Erro 409: "Duplicate lead"

**Causa:** Lead com mesmo email criado recentemente (últimos 5 minutos).

**Solução:**
- Use `Idempotency-Key` header para requisições idempotentes
- Aguarde 5 minutos ou use email diferente
- Verifique se não está enviando requisições duplicadas

### Erro 413: "Request body too large"

**Causa:** Body excede o limite do endpoint.

**Solução:**
- Currency: máximo 10KB
- Leads: máximo 1MB
- Reduza o tamanho do payload
- Para batch, reduza número de itens

### Erro 429: "Too many requests"

**Causa:** Rate limit excedido.

**Solução:**
- Aguarde o reset (ver `X-RateLimit-Reset` header)
- Reduza frequência de requisições
- Use cache quando possível
- Considere aumentar limites se necessário

### Endpoint retorna 404

**Causa:** Rota não encontrada ou path incorreto.

**Solução:**
- Verifique se está usando `/api/v1/` prefix
- Verifique se o método HTTP está correto (GET, POST)
- Consulte [API Reference](./API.md) para paths corretos

## Problemas de Performance

### Requisições lentas

**Causa:** Vários fatores possíveis.

**Soluções:**
1. **Verifique cache:**
   - Currency rates devem estar em cache
   - Geolocation deve estar em cache
   - Verifique cache hit rate nos logs

2. **Verifique database:**
   - Queries podem estar lentas
   - Verifique se indexes estão criados
   - Use `EXPLAIN` para analisar queries

3. **Verifique APIs externas:**
   - APIs externas podem estar lentas
   - Timeout configurado para 5 segundos
   - Retry pode estar adicionando latência

4. **Verifique logs:**
   ```bash
   # Filtrar requisições lentas
   grep "duration.*[5-9][0-9][0-9]ms" logs.txt
   ```

### Memory leaks

**Causa:** Conexões não fechadas ou cache crescendo.

**Solução:**
1. Verifique connection pooling
2. Configure TTL apropriado para cache
3. Monitore memory usage
4. Use `bun --inspect` para debugging

## Problemas de Build

### Erro: "Cannot find type definition file for 'bun-types'"

**Causa:** `bun-types` não instalado.

**Solução:**
```bash
bun add -d bun-types
```

### Build falha com erros TypeScript

**Causa:** Erros de tipo ou configuração.

**Solução:**
```bash
# Verificar erros
bun run tsc --noEmit

# Limpar e reinstalar
rm -rf node_modules bun.lockb dist
bun install
bun run build
```

### Build funciona mas runtime falha

**Causa:** Problemas com imports ou paths.

**Solução:**
- Verifique se todos os imports estão corretos
- Verifique `tsconfig.json`
- Use paths absolutos se necessário

## Problemas de Testes

### Testes falham com "Cannot find module"

**Causa:** Imports incorretos ou paths não resolvidos.

**Solução:**
```typescript
// Use paths relativos corretos
import app from '../../src/index'; // ✅
import app from '@/src/index';     // ❌ (se não configurado)
```

### Testes de lead falham com 409

**Causa:** Email duplicado entre testes.

**Solução:**
```typescript
// Use emails únicos
const uniqueEmail = `test-${Date.now()}@example.com`;
```

### Testes não encontram rotas

**Causa:** Rota não registrada ou path incorreto.

**Solução:**
- Verifique se a rota está em `src/index.ts`
- Use `testClient` corretamente:
```typescript
const client = testClient(app);
const res = await client.api.v1.currency.convert.$post({ ... });
```

## Problemas de Logging

### Logs não aparecem

**Causa:** `LOG_LEVEL` muito alto ou logger não configurado.

**Solução:**
```bash
# Em desenvolvimento
LOG_LEVEL=debug bun run dev

# Verificar configuração
cat src/utils/logger.ts
```

### Logs muito verbosos

**Causa:** `LOG_LEVEL=debug` em produção.

**Solução:**
```bash
LOG_LEVEL=info bun run dev  # ou 'warn', 'error'
```

## Problemas de Deploy

### Deploy falha no build

**Causa:** Dependências ou build command incorreto.

**Solução:**
- Verifique se `bun` está disponível na plataforma
- Use build command: `bun install && bun run build`
- Verifique se todas as dependências estão em `package.json`

### Variáveis de ambiente não carregadas

**Causa:** Variáveis não configuradas na plataforma.

**Solução:**
- Configure todas as variáveis na dashboard da plataforma
- Verifique se nomes estão corretos (case-sensitive)
- Use `.env.example` como referência

### Health check falha em produção

**Causa:** Database ou Redis não acessível.

**Solução:**
1. Verifique connection strings
2. Verifique firewall/whitelist
3. Teste conexões localmente com mesmas credenciais
4. Verifique logs do health check

## Debugging

### Habilitar Debug Mode

```bash
LOG_LEVEL=debug NODE_ENV=development bun run dev
```

### Ver Request IDs

Cada requisição tem um `X-Request-ID`. Use para rastrear:

```bash
# Buscar todos os logs de uma requisição
grep "requestId:abc123" logs.txt
```

### Verificar Database Queries

Ative query logging:

```typescript
// src/db/client.ts
const db = drizzle(sqlClient, {
  logger: process.env.NODE_ENV === 'development',
});
```

### Verificar Cache

```typescript
// Adicione logging temporário
import { redis } from './cache/redis';

const cached = await redis.get('key');
console.log('Cache hit:', !!cached);
```

### Inspectar Requisições

Use a página de teste:
```
http://localhost:3003/test
```

Ou use curl com verbose:
```bash
curl -v -X POST http://localhost:3003/api/v1/currency/convert \
  -H "Content-Type: application/json" \
  -d '{"amount": 100, "fromCurrency": "BRL"}'
```

## Erros Comuns e Soluções

### "TypeError: Cannot read property 'X' of undefined"

**Causa:** Acesso a propriedade de objeto undefined.

**Solução:**
- Use optional chaining: `obj?.property`
- Verifique se objeto existe antes de acessar
- Adicione validação

### "ZodError: Invalid input"

**Causa:** Dados não passam na validação Zod.

**Solução:**
- Verifique formato dos dados
- Veja `errors` na resposta para detalhes
- Consulte schema em `src/utils/validation.ts`

### "AppError: Currency not found"

**Causa:** Moeda não existe no banco de dados.

**Solução:**
- Execute seeders: `bun run db:seed`
- Verifique se moeda está em `currencies` table
- Use código ISO 4217 válido (BRL, USD, EUR, etc.)

### "HTTPException: Too many requests"

**Causa:** Rate limit excedido.

**Solução:**
- Aguarde reset (ver `X-RateLimit-Reset`)
- Configure Redis para rate limiting funcionar
- Ajuste limites se necessário

## Performance Issues

### Queries lentas

**Diagnóstico:**
```sql
-- Ver slow queries
SELECT * FROM pg_stat_statements 
ORDER BY mean_exec_time DESC 
LIMIT 10;
```

**Solução:**
- Adicione indexes
- Otimize queries
- Use connection pooling

### Cache não funcionando

**Diagnóstico:**
- Verifique se Redis está conectado
- Verifique TTL dos caches
- Monitore cache hit rate

**Solução:**
- Configure Redis corretamente
- Ajuste TTL se necessário
- Verifique keys no Redis

## Ajuda Adicional

### Recursos

- [Hono Documentation](https://hono.dev/)
- [Drizzle ORM Docs](https://orm.drizzle.team/)
- [Bun Documentation](https://bun.sh/docs)
- [Zod Documentation](https://zod.dev/)

### Verificar Status

```bash
# Health check
curl http://localhost:3003/health

# Ver logs
tail -f logs.txt  # ou onde seus logs estão

# Verificar processos
ps aux | grep bun
```

### Resetar Ambiente

```bash
# Limpar tudo e recomeçar
rm -rf node_modules bun.lockb dist .env
bun install
cp .env.example .env
# Configure .env
bun run db:migrate
bun run db:seed
bun run dev
```

## Próximos Passos

Se o problema persistir:

1. Verifique [Development Guide](./DEVELOPMENT.md)
2. Consulte [API Reference](./API.md)
3. Veja [Architecture](./ARCHITECTURE.md) para entender o sistema
4. Abra uma issue no [repositório GitHub](https://github.com/heyjunin/hono-flash) (se aplicável)

