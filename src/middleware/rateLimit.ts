import { Ratelimit } from '@upstash/ratelimit';
import { redis } from '../cache/redis';
import { HTTPException } from 'hono/http-exception';
import { logger } from '../utils/logger';

// Rate limiters por endpoint (só cria se Redis estiver disponível)
let currencyRateLimit: Ratelimit | null = null;
let geoRateLimit: Ratelimit | null = null;
let leadsRateLimit: Ratelimit | null = null;
let defaultRateLimit: Ratelimit | null = null;

// Verifica se Redis está disponível (não é mock)
const isRedisAvailable = redis && typeof redis.ping === 'function';

if (isRedisAvailable) {
  currencyRateLimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(100, '1 m'), // 100 req/min
    analytics: true,
  });

  geoRateLimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(200, '1 m'), // 200 req/min
    analytics: true,
  });

  leadsRateLimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(50, '1 m'), // 50 req/min (mais restritivo)
    analytics: true,
  });

  defaultRateLimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(1000, '1 m'), // 1000 req/min para outros endpoints
    analytics: true,
  });
}

/**
 * Extrai IP do request
 */
function getClientIP(request: Request): string {
  const cfConnectingIP = request.headers.get('CF-Connecting-IP');
  if (cfConnectingIP) return cfConnectingIP;

  const xForwardedFor = request.headers.get('X-Forwarded-For');
  if (xForwardedFor) {
    return xForwardedFor.split(',')[0].trim();
  }

  const xRealIP = request.headers.get('X-Real-IP');
  if (xRealIP) return xRealIP;

  return 'unknown';
}

/**
 * Middleware de rate limiting
 */
export function rateLimitMiddleware(limiter: Ratelimit | null) {
  return async (c: any, next: () => Promise<void>) => {
    // Skip rate limiting se limiter não estiver disponível
    if (!limiter) {
      await next();
      return;
    }
    const ip = getClientIP(c.req.raw);
    const identifier = ip === 'unknown' ? c.req.path : ip;

    try {
      const { success, limit, remaining, reset } = await limiter.limit(identifier);

      // Adiciona headers de rate limit
      c.header('X-RateLimit-Limit', limit.toString());
      c.header('X-RateLimit-Remaining', remaining.toString());
      c.header('X-RateLimit-Reset', new Date(reset).toISOString());

      if (!success) {
        logger.warn({ ip, path: c.req.path }, 'Rate limit exceeded');
        throw new HTTPException(429 as any, {
          message: 'Too many requests. Please try again later.',
        });
      }

      await next();
    } catch (error) {
      if (error instanceof HTTPException) {
        throw error;
      }
      // Se Redis falhar, permite a requisição (fail open)
      logger.error({ error }, 'Rate limit check failed, allowing request');
      await next();
    }
  };
}

// Exporta rate limiters específicos
export const currencyRateLimitMiddleware = rateLimitMiddleware(currencyRateLimit);
export const geoRateLimitMiddleware = rateLimitMiddleware(geoRateLimit);
export const leadsRateLimitMiddleware = rateLimitMiddleware(leadsRateLimit);
export const defaultRateLimitMiddleware = rateLimitMiddleware(defaultRateLimit);

