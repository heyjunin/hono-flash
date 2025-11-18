import type { Context, Next } from 'hono';
import { redis } from '../cache/redis';
import { logger } from '../utils/logger';

const IDEMPOTENCY_TTL = 86400; // 24 horas

/**
 * Middleware de idempotency keys para POST requests
 */
export async function idempotencyMiddleware(c: Context, next: Next) {
  // Apenas para métodos POST
  if (c.req.method !== 'POST') {
    await next();
    return;
  }

  const idempotencyKey = c.req.header('Idempotency-Key');
  
  if (!idempotencyKey) {
    await next();
    return;
  }

  // Verifica se já existe resposta em cache
  const cacheKey = `idempotency:${idempotencyKey}`;
  const cachedResponse = await redis.get<string>(cacheKey);

  if (cachedResponse) {
    try {
      const { status, headers, body } = JSON.parse(cachedResponse);
      
      // Retorna resposta em cache
      const response = new Response(body, {
        status,
        headers: new Headers(headers),
      });
      
      logger.debug({ idempotencyKey }, 'Returning cached response for idempotency key');
      return response;
    } catch (error) {
      logger.warn({ error, idempotencyKey }, 'Failed to parse cached idempotency response');
    }
  }

  // Executa a requisição normalmente
  await next();

  // Cacheia a resposta
  try {
    const response = c.res;
    const body = await response.clone().text();
    
    const responseData = {
      status: response.status,
      headers: Object.fromEntries(response.headers.entries()),
      body,
    };

    await redis.set(cacheKey, JSON.stringify(responseData), { ex: IDEMPOTENCY_TTL });
    
    // Adiciona header indicando que a resposta foi cacheada
    c.header('X-Idempotency-Key', idempotencyKey);
  } catch (error) {
    logger.warn({ error, idempotencyKey }, 'Failed to cache idempotency response');
  }
}

