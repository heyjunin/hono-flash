import { redis } from '../cache/redis';
import { logger } from '../utils/logger';

const METRICS_TTL = 86400; // 24 horas

/**
 * Registra métricas de requisição
 */
export async function recordMetrics(
  endpoint: string,
  method: string,
  status: number,
  duration: number
) {
  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const hour = Math.floor(timestamp / 3600);
    
    // Contador de requisições por endpoint
    const requestKey = `metrics:requests:${endpoint}:${method}:${hour}`;
    await redis.incr(requestKey);
    await redis.expire(requestKey, METRICS_TTL);

    // Contador de erros
    if (status >= 400) {
      const errorKey = `metrics:errors:${endpoint}:${method}:${hour}`;
      await redis.incr(errorKey);
      await redis.expire(errorKey, METRICS_TTL);
    }

    // Tempo de resposta (usando sorted set para calcular média)
    const durationKey = `metrics:duration:${endpoint}:${method}:${hour}`;
    await redis.zadd(durationKey, { score: duration, member: timestamp.toString() });
    await redis.expire(durationKey, METRICS_TTL);
  } catch (error) {
    // Não falha a requisição se métricas falharem
    logger.warn({ error }, 'Failed to record metrics');
  }
}

/**
 * Obtém métricas de um endpoint
 */
export async function getMetrics(endpoint: string, method: string, hours: number = 24) {
  try {
    const now = Math.floor(Date.now() / 1000);
    const startHour = Math.floor((now - hours * 3600) / 3600);
    const endHour = Math.floor(now / 3600);

    let totalRequests = 0;
    let totalErrors = 0;
    const durations: number[] = [];

    for (let hour = startHour; hour <= endHour; hour++) {
      const requestKey = `metrics:requests:${endpoint}:${method}:${hour}`;
      const errorKey = `metrics:errors:${endpoint}:${method}:${hour}`;
      const durationKey = `metrics:duration:${endpoint}:${method}:${hour}`;

      const requests = await redis.get<number>(requestKey) || 0;
      const errors = await redis.get<number>(errorKey) || 0;
      const durationCount = await redis.zcard(durationKey) || 0;

      totalRequests += requests;
      totalErrors += errors;

      // Calcula média de duração
      if (durationCount > 0) {
        const scores = await redis.zrange(durationKey, 0, -1, { withScores: true });
        if (Array.isArray(scores)) {
          for (let i = 1; i < scores.length; i += 2) {
            durations.push(Number(scores[i]));
          }
        }
      }
    }

    const avgDuration = durations.length > 0
      ? durations.reduce((a, b) => a + b, 0) / durations.length
      : 0;

    const errorRate = totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0;

    return {
      endpoint,
      method,
      period: `${hours}h`,
      totalRequests,
      totalErrors,
      errorRate: Number(errorRate.toFixed(2)),
      avgDuration: Number(avgDuration.toFixed(2)),
    };
  } catch (error) {
    logger.error({ error }, 'Failed to get metrics');
    return null;
  }
}

