import type { ConnectionOptions } from "bullmq";
import IORedis, { type RedisOptions } from "ioredis";
import { env } from "../config/env";
import { logger } from "../utils/logger";

/**
 * Configurações compartilhadas para conexões Redis
 */
function getRedisOptions() {
  return {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    // lazyConnect: false - conecta imediatamente para detectar erros cedo
    // Configurações para melhor estabilidade
    retryStrategy: (times: number) => {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
    reconnectOnError: (err: Error) => {
      const targetError = "READONLY";
      if (err.message.includes(targetError)) {
        // Reconecta apenas em caso de erro READONLY
        return true;
      }
      return false;
    },
  };
}

/**
 * Cria uma conexão Redis individual
 */
function createSingleRedisConnection(redisUrl: string): IORedis {
  let redis: IORedis;

  if (redisUrl.startsWith("rediss://")) {
    // Parse manual da URL rediss:// para garantir configuração correta
    const url = new URL(redisUrl);
    const host = url.hostname;
    const port = parseInt(url.port || "6379", 10);

    // Extrai a senha da URL
    // Formato: rediss://default:PASSWORD@host:port
    // ou: rediss://:PASSWORD@host:port
    let password = url.password;
    if (!password && url.username && url.username !== "default") {
      // Se não tem password mas tem username, pode ser que o password esteja no username
      // (alguns formatos de URL do Upstash)
      const parts = url.username.split(":");
      if (parts.length > 1) {
        password = parts.slice(1).join(":");
      }
    }

    logger.info(
      {
        originalUrl: redisUrl,
        parsedHost: host,
        parsedPort: port,
        hasPassword: !!password,
        username: url.username,
      },
      "Parsing rediss:// URL for Upstash"
    );

    // Configura explicitamente host, port, password e TLS
    // Isso garante que o ioredis não tente usar localhost
    // IMPORTANTE: Não passar a URL completa quando especificamos host/port explicitamente
    const options: RedisOptions = {
      ...getRedisOptions(),
      host, // Host do Upstash
      port, // Porta do Upstash
      password: password || undefined, // Password do Upstash
      family: 4, // Força IPv4
      tls: {
        rejectUnauthorized: true,
      },
    };

    logger.info(
      { host, port, hasPassword: !!password },
      "Creating Redis connection with TLS for Upstash"
    );

    // Cria a conexão sem passar a URL (usa apenas as opções)
    redis = new IORedis(options);
  } else {
    // Para redis:// ou outras URLs, usa diretamente
    redis = new IORedis(redisUrl, getRedisOptions());
  }

  redis.on("error", (error) => {
    logger.error({ error }, "Redis connection error");
  });

  redis.on("connect", () => {
    logger.info("Redis connected for BullMQ");
  });

  redis.on("ready", () => {
    logger.info("Redis ready for BullMQ");
  });

  redis.on("close", () => {
    logger.warn("Redis connection closed");
  });

  redis.on("reconnecting", (delay: number) => {
    logger.info({ delay }, "Redis reconnecting");
  });

  return redis;
}

/**
 * Cria conexão Redis para BullMQ usando ioredis
 *
 * BullMQ requer duas conexões:
 * - client: conexão normal para operações regulares
 * - blockingConnection: conexão de bloqueio para BRPOP/BLPOP
 *
 * Suporta:
 * - Redis local (redis://)
 * - Upstash Redis via TCP com SSL (rediss://)
 *
 * O ioredis suporta nativamente o protocolo rediss:// do Upstash
 */
export function createRedisConnection(): ConnectionOptions | null {
  const redisUrl = env.UPSTASH_REDIS_URL;

  if (!redisUrl) {
    logger.warn("Redis not configured, queue features disabled");
    return null;
  }

  try {
    // Cria duas conexões: uma normal e uma para blocking operations
    // BullMQ precisa de ambas para funcionar corretamente
    const client = createSingleRedisConnection(redisUrl);
    const blockingConnection = createSingleRedisConnection(redisUrl);

    // BullMQ ConnectionOptions aceita objeto com client e blockingConnection
    // O tipo ConnectionOptions do BullMQ é complexo, então usamos type assertion
    return {
      client,
      blockingConnection,
    } as unknown as ConnectionOptions;
  } catch (error) {
    logger.error({ error }, "Failed to create Redis connection for BullMQ");
    return null;
  }
}
