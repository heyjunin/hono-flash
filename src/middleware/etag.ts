import type { Context, Next } from 'hono';
import { createHash } from 'crypto';

/**
 * Middleware de ETags para cache condicional
 */
export async function etagMiddleware(c: Context, next: Next) {
  await next();

  // Apenas para métodos GET
  if (c.req.method !== 'GET') {
    return;
  }

  // Lê o body da resposta
  const response = c.res;
  const body = await response.clone().text();
  
  // Gera ETag baseado no hash do conteúdo
  const etag = createHash('md5').update(body).digest('hex');
  const etagHeader = `"${etag}"`;
  
  // Verifica se o cliente enviou If-None-Match
  const ifNoneMatch = c.req.header('If-None-Match');
  
  if (ifNoneMatch === etagHeader) {
    // Conteúdo não modificado, retorna 304
    return c.body(null, 304);
  }
  
  // Adiciona ETag ao header
  c.header('ETag', etagHeader);
  c.header('Cache-Control', 'no-cache'); // ETags requerem revalidação
}

