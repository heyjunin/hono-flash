import { Hono } from 'hono';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { HonoAdapter } from '@bull-board/hono';
import { getEmailQueue } from '../queue/email.queue';
import { logger } from '../utils/logger';
import type { AuthType } from '../lib/auth/types';

/**
 * Rota para BullBoard dashboard
 * Dashboard de monitoramento de filas BullMQ
 * 
 * Acesso: /admin/queues
 * 
 * Nota: Em produção, considere proteger esta rota com autenticação
 */
export const bullboardRoutes = new Hono<{ Variables: AuthType }>();

// Inicializa BullBoard
const serverAdapter = new HonoAdapter();
serverAdapter.setBasePath('/admin/queues');

// Adiciona fila de emails ao dashboard
const emailQueue = getEmailQueue();
const queues = [];

if (emailQueue) {
  queues.push(new BullMQAdapter(emailQueue));
  logger.info('BullBoard initialized with email queue');
} else {
  logger.warn('BullBoard initialized without queues (Redis not available)');
}

// Cria o dashboard
if (queues.length > 0) {
  createBullBoard({
    queues,
    serverAdapter,
  });
}

// Rota do dashboard - precisa capturar todas as rotas do BullBoard
bullboardRoutes.all('/admin/queues/*', async (c) => {
  const handler = serverAdapter.getRouter();
  return handler(c.req.raw, c.env, c.executionCtx);
});

