import { getRuntimeKey } from "hono/adapter";

/**
 * Helper para obter variáveis de ambiente de forma compatível com diferentes runtimes
 * Usa a forma apropriada baseada no runtime detectado
 */
export function getEnvVar(key: string): string | undefined {
  const runtime = getRuntimeKey();

  switch (runtime) {
    case "bun":
      // Bun suporta tanto Bun.env quanto process.env
      return (globalThis as any).Bun?.env?.[key] || process.env[key];
    case "deno":
      // Deno usa Deno.env
      return (globalThis as any).Deno?.env?.get?.(key);
    case "workerd":
      // Cloudflare Workers - precisa ser passado via Bindings
      // Para configuração inicial, ainda usa process.env como fallback
      return process.env[key];
    case "node":
    case "edge-light":
    case "fastly":
    case "other":
    default:
      // Node.js e outros usam process.env
      return process.env[key];
  }
}

/**
 * Helper para obter variável de ambiente com valor padrão
 */
export function getEnvVarWithDefault(key: string, defaultValue: string): string {
  return getEnvVar(key) || defaultValue;
}

/**
 * Helper para obter variável de ambiente obrigatória
 * Lança erro se não estiver definida
 */
export function getRequiredEnvVar(key: string): string {
  const value = getEnvVar(key);
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

