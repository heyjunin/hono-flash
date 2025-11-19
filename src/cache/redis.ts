import { Redis } from "@upstash/redis";

// @upstash/redis requer URL REST API (https://), não TCP (rediss://)
// Prioriza UPSTASH_REDIS_REST_URL, mas aceita UPSTASH_REDIS_URL se for https://
const restUrl = process.env.UPSTASH_REDIS_REST_URL;
const restToken = process.env.UPSTASH_REDIS_REST_TOKEN;

// Se não tiver REST_URL, tenta usar UPSTASH_REDIS_URL mas só se for https://
let redisUrl = restUrl;
let redisToken = restToken;

if (!redisUrl && process.env.UPSTASH_REDIS_URL?.startsWith("https://")) {
  redisUrl = process.env.UPSTASH_REDIS_URL;
  redisToken = process.env.UPSTASH_REDIS_TOKEN || restToken;
}

// Cria instância do Redis ou mock em desenvolvimento
let redisInstance: Redis | any;

if (!redisUrl || !redisToken) {
  // Em desenvolvimento, permite continuar sem Redis (mas avisa)
  if (process.env.NODE_ENV === "development") {
    console.warn("⚠️  Redis não configurado. Cache desabilitado.");
    // Mock do Redis que não faz nada
    redisInstance = {
      get: async () => null,
      set: async () => {},
    };
  } else {
    throw new Error(
      "UPSTASH_REDIS_URL (or UPSTASH_REDIS_REST_URL) and UPSTASH_REDIS_TOKEN (or UPSTASH_REDIS_REST_TOKEN) environment variables are required"
    );
  }
} else {
  redisInstance = new Redis({
    url: redisUrl,
    token: redisToken,
  });
}

export const redis = redisInstance;

// Helper functions para cache de cotações
const CACHE_TTL = 3600; // 1 hora em segundos

export async function getCachedRate(
  baseCurrency: string,
  targetCurrency: string
): Promise<number | null> {
  const key = `currency_rate:${baseCurrency}:${targetCurrency}`;
  const cached = (await redis.get(key)) as string | null;
  return cached ? parseFloat(cached) : null;
}

export async function setCachedRate(
  baseCurrency: string,
  targetCurrency: string,
  rate: number
): Promise<void> {
  const key = `currency_rate:${baseCurrency}:${targetCurrency}`;
  await redis.set(key, rate.toString(), { ex: CACHE_TTL });
}

// Cache de moedas válidas (24 horas)
const VALID_CURRENCIES_TTL = 86400;

export async function getValidCurrencies(): Promise<Set<string> | null> {
  const key = "valid_currencies";
  const cached = (await redis.get(key)) as string[] | null;
  return cached ? new Set(cached) : null;
}

export async function setValidCurrencies(currencies: string[]): Promise<void> {
  const key = "valid_currencies";
  await redis.set(key, currencies, { ex: VALID_CURRENCIES_TTL });
}
