// Carrega variáveis de ambiente
// Bun carrega .env automaticamente, mas este arquivo garante que está disponível
// e valida as variáveis necessárias

// Valida variáveis obrigatórias
const requiredEnvVars = ['DATABASE_URL'];

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    throw new Error(`Missing required environment variable: ${envVar}`);
  }
}

export const env = {
  DATABASE_URL: process.env.DATABASE_URL!,
  UPSTASH_REDIS_URL: process.env.UPSTASH_REDIS_URL || process.env.UPSTASH_REDIS_REST_URL,
  UPSTASH_REDIS_TOKEN: process.env.UPSTASH_REDIS_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS?.split(',') || ['*'],
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  NODE_ENV: process.env.NODE_ENV || 'development',
  CURRENCY_API_KEY: process.env.CURRENCY_API_KEY,
};

