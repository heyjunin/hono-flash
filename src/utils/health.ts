import { db } from '../db/client';
import { redis } from '../cache/redis';
import { logger } from './logger';
import { sql } from 'drizzle-orm';

/**
 * Verifica status do banco de dados
 */
export async function checkDatabase(): Promise<boolean> {
  try {
    // Usa sql template do drizzle
    const result = await db.execute(sql`SELECT 1 as health`);
    return result.rows.length > 0;
  } catch (error) {
    logger.error({ error }, 'Database health check failed');
    return false;
  }
}

/**
 * Verifica status do Redis
 */
export async function checkRedis(): Promise<boolean> {
  try {
    // Se Redis é mock (não configurado), retorna false
    if (!redis || typeof redis.ping !== 'function') {
      return false;
    }
    await redis.ping();
    return true;
  } catch (error) {
    logger.error({ error }, 'Redis health check failed');
    return false;
  }
}

/**
 * Health check completo
 */
export async function healthCheck() {
  const dbStatus = await checkDatabase();
  const redisStatus = await checkRedis();

  const overallStatus = dbStatus && redisStatus ? 'ok' : 'degraded';

  return {
    status: overallStatus,
    timestamp: new Date().toISOString(),
    services: {
      database: {
        status: dbStatus ? 'ok' : 'error',
      },
      cache: {
        status: redisStatus ? 'ok' : 'error',
      },
    },
    version: process.env.npm_package_version || '1.0.0',
    uptime: process.uptime(),
  };
}

