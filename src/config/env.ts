// Carrega variáveis de ambiente usando helper compatível com diferentes runtimes
import {
  getEnvVar,
  getEnvVarWithDefault,
  getRequiredEnvVar,
} from "../utils/getEnv";

// Helper para obter variável obrigatória com fallback para testes
function getRequiredEnvVarWithTestFallback(key: string, testFallback: string): string {
  const isTest = getEnvVar("NODE_ENV") === "test";
  if (isTest) {
    return getEnvVar(key) || testFallback;
  }
  return getRequiredEnvVar(key);
}

// Valida variáveis obrigatórias (com fallback para testes)
const isTest = getEnvVar("NODE_ENV") === "test";
const databaseUrl = isTest
  ? getEnvVar("DATABASE_URL") || "postgresql://test:test@localhost:5432/test"
  : getRequiredEnvVar("DATABASE_URL");

if (!databaseUrl) {
  throw new Error(`Missing required environment variable: DATABASE_URL`);
}

export const env = {
  DATABASE_URL: databaseUrl,
  UPSTASH_REDIS_URL:
    getEnvVar("UPSTASH_REDIS_URL") || getEnvVar("UPSTASH_REDIS_REST_URL"),
  UPSTASH_REDIS_TOKEN:
    getEnvVar("UPSTASH_REDIS_TOKEN") || getEnvVar("UPSTASH_REDIS_REST_TOKEN"),
  ALLOWED_ORIGINS: getEnvVar("ALLOWED_ORIGINS")?.split(",") || ["*"],
  LOG_LEVEL: getEnvVarWithDefault("LOG_LEVEL", "info"),
  NODE_ENV: getEnvVarWithDefault("NODE_ENV", "development"),
  CURRENCY_API_KEY: getEnvVar("CURRENCY_API_KEY"),
  // JWT Authentication (com fallback para testes)
  JWT_SECRET: getRequiredEnvVarWithTestFallback(
    "JWT_SECRET",
    "test-jwt-secret-key-minimum-32-characters-long-for-testing"
  ),
  // Stripe
  STRIPE_API_KEY: getEnvVar("STRIPE_API_KEY"),
  STRIPE_WEBHOOK_SECRET: getEnvVar("STRIPE_WEBHOOK_SECRET"),
  // Social Providers
  GITHUB_CLIENT_ID: getEnvVar("GITHUB_CLIENT_ID"),
  GITHUB_CLIENT_SECRET: getEnvVar("GITHUB_CLIENT_SECRET"),
  GOOGLE_CLIENT_ID: getEnvVar("GOOGLE_CLIENT_ID"),
  GOOGLE_CLIENT_SECRET: getEnvVar("GOOGLE_CLIENT_SECRET"),
  DISCORD_CLIENT_ID: getEnvVar("DISCORD_CLIENT_ID"),
  DISCORD_CLIENT_SECRET: getEnvVar("DISCORD_CLIENT_SECRET"),
  // OpenAuth
  OPENAUTH_ISSUER_URL: getEnvVar("OPENAUTH_ISSUER_URL"),
  OPENAUTH_CLIENT_ID: getEnvVar("OPENAUTH_CLIENT_ID"),
  OPENAUTH_CLIENT_SECRET: getEnvVar("OPENAUTH_CLIENT_SECRET"),
  // Server
  PORT: getEnvVar("PORT"),
  HOST: getEnvVar("HOST"),
  API_BASE_URL: getEnvVar("API_BASE_URL"),
  // Email Configuration
  EMAIL_ENABLED: getEnvVarWithDefault("EMAIL_ENABLED", "false"),
  EMAIL_VERIFICATION_ENABLED: getEnvVarWithDefault("EMAIL_VERIFICATION_ENABLED", "false"),
  EMAIL_FROM: getEnvVar("EMAIL_FROM"),
  EMAIL_PROVIDER: getEnvVarWithDefault("EMAIL_PROVIDER", "console"),
  RESEND_API_KEY: getEnvVar("RESEND_API_KEY"),
  SENDGRID_API_KEY: getEnvVar("SENDGRID_API_KEY"),
  FRONTEND_URL: getEnvVar("FRONTEND_URL") || getEnvVar("API_BASE_URL") || "http://localhost:3000",
};
