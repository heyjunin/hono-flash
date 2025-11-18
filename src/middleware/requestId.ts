import { nanoid } from 'nanoid';
import type { Context } from 'hono';
import type { AppVariables } from '../types';

/**
 * Middleware para gerar Request ID único
 */
export async function requestIdMiddleware(
  c: Context<{ Variables: AppVariables }>,
  next: () => Promise<void>
) {
  const requestId = nanoid();
  
  // Adiciona ao contexto para uso nos logs
  c.set('requestId', requestId);
  
  // Adiciona ao header de resposta
  c.header('X-Request-ID', requestId);
  
  await next();
}

