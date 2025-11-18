import type { Context, Next } from 'hono';

/**
 * Middleware para adicionar cache headers
 */
export function cacheHeadersMiddleware(
  maxAge: number,
  staleWhileRevalidate?: number
) {
  return async (c: Context, next: Next) => {
    await next();

    let cacheControl = `public, max-age=${maxAge}`;
    if (staleWhileRevalidate) {
      cacheControl += `, stale-while-revalidate=${staleWhileRevalidate}`;
    }

    c.header('Cache-Control', cacheControl);
  };
}

