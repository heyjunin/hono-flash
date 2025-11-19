// Carrega variáveis de ambiente primeiro
import "./config/env";

import { Hono } from "hono";
import { cors } from "hono/cors";
import { compressionMiddleware } from "./middleware/compression";
import { recordMetrics } from "./middleware/metrics";
import {
  currencyRateLimitMiddleware,
  geoRateLimitMiddleware,
  leadsRateLimitMiddleware,
} from "./middleware/rateLimit";
import { requestIdMiddleware } from "./middleware/requestId";
import { authMiddleware } from "./middleware/auth";
import { authRoutes } from "./routes/auth";
import { oauthRoutes } from "./routes/oauth";
import { bullboardRoutes } from "./routes/bullboard";
import { currencyRoutes } from "./routes/currency";
import { docsRoutes } from "./routes/docs";
import { geoRoutes } from "./routes/geo";
import { leadsRoutes } from "./routes/leads";
import { permissionsExampleRoutes } from "./routes/permissions-example";
import { statsRoutes } from "./routes/stats";
import { testRoutes } from "./routes/test";
import { initializeProviders } from "./lib/auth/oauth/providers";
import { initializeEmailQueue, closeEmailQueue } from "./queue/email.queue";
import type { AppVariables, AuthType, OrganizationType } from "./types";
import { organizationMiddleware } from "./middleware/organization";
import { organizationRoutes } from "./routes/organizations";
import { handleError } from "./utils/errors";
import { healthCheck } from "./utils/health";
import { logger } from "./utils/logger";
import { env as appEnv } from "./config/env";

const app = new Hono<{ Variables: AppVariables & AuthType & OrganizationType }>()
  // Security Headers
  .use("*", async (c, next) => {
    // Security headers
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("X-XSS-Protection", "1; mode=block");
    c.header("Referrer-Policy", "strict-origin-when-cross-origin");
    c.header("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
    
    // CSP (Content Security Policy) - ajuste conforme necessário
    if (appEnv.NODE_ENV === "production") {
      c.header(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:;"
      );
    }
    
    await next();
  })
  // Middleware de CORS
  .use(
    "*",
    cors({
      origin: appEnv.ALLOWED_ORIGINS,
      allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization", "X-Request-ID", "X-Refresh-Token", "X-Organization-Id", "X-Organization-Slug"],
      credentials: true,
    })
  )
  // Request ID
  .use("*", requestIdMiddleware)
  // Compressão de respostas
  .use("*", compressionMiddleware)
  // Middleware de logging e métricas
  .use("*", async (c, next) => {
    const start = Date.now();
    const requestId = c.get("requestId") || "unknown";
    const userAgent = c.req.header("user-agent") || "unknown";
    const ip =
      c.req.header("x-forwarded-for") || c.req.header("x-real-ip") || "unknown";

    await next();

    const duration = Date.now() - start;
    const endpoint = c.req.path;
    const method = c.req.method;
    const status = c.res.status;

    // Adiciona header de versão da API
    if (endpoint.startsWith('/api/v1/')) {
      c.header('X-API-Version', 'v1');
    } else if (endpoint.startsWith('/api/')) {
      c.header('X-API-Version', 'v1'); // Rotas antigas também são v1
    }

    // Log com request ID, User-Agent e IP
    logger.info({
      requestId,
      method,
      path: endpoint,
      status,
      duration: `${duration}ms`,
      userAgent,
      ip,
    });

    // Registra métricas
    await recordMetrics(endpoint, method, status, duration);
  })
  // Middleware de autenticação (opcional - adiciona user/session ao contexto)
  .use("*", authMiddleware)
  // Middleware de organização (após autenticação)
  .use("*", organizationMiddleware)
  // Rotas de autenticação customizada
  .route("/api/auth", authRoutes)
  // Rotas OAuth
  .route("/api/auth/oauth", oauthRoutes)
  // Rotas de organizações
  .route("/api/organizations", organizationRoutes)
  // BullBoard dashboard (monitoramento de filas)
  .route("/", bullboardRoutes)
  // Rotas de permissões (exemplos de uso do sistema de auth/roles)
  .route("/api/v1/permissions", permissionsExampleRoutes)
  // Rotas versionadas v1
  .use("/api/v1/currency/*", currencyRateLimitMiddleware)
  .route("/api/v1/currency", currencyRoutes)
  .use("/api/v1/geo/*", geoRateLimitMiddleware)
  .route("/api/v1/geo", geoRoutes)
  .use("/api/v1/leads/*", leadsRateLimitMiddleware)
  .route("/api/v1/leads", leadsRoutes)
  .route("/api/v1/stats", statsRoutes)
  // Rotas antigas (compatibilidade) - redirecionam para v1
  .use("/api/currency/*", currencyRateLimitMiddleware)
  .route("/api/currency", currencyRoutes)
  .use("/api/geo/*", geoRateLimitMiddleware)
  .route("/api/geo", geoRoutes)
  .use("/api/leads/*", leadsRateLimitMiddleware)
  .route("/api/leads", leadsRoutes)
  .route("/api/stats", statsRoutes)
  .route("/", docsRoutes)
  // Rota de teste com RPC Client
  .route("/", testRoutes)
  // Health check melhorado
  .get("/health", async (c) => {
    const health = await healthCheck();
    return c.json(health, health.status === "ok" ? 200 : 503);
  })
  // Error handler global
  .onError((err, c) => {
    const error = handleError(err);

    // Não loga erros de validação como erros críticos
    if (error.status !== 400) {
      logger.error({ error: err }, "Request error");
    }

    // Retorna detalhes de validação se disponível
    const response: {
      error: string;
      code?: string;
      errors?: unknown;
      details?: unknown;
    } = {
      error: error.message,
    };

    // Adiciona código de erro se disponível
    if ((error as any).code) {
      response.code = (error as any).code;
    }

    if (
      error.cause &&
      typeof error.cause === "object" &&
      "errors" in error.cause
    ) {
      response.errors = (error.cause as { errors: unknown }).errors;
      if ("details" in error.cause) {
        response.details = (error.cause as { details: unknown }).details;
      }
    }

    return c.json(response, error.status);
  });

// Inicia o servidor apenas se não estiver sendo importado (para testes)
// @ts-ignore - Bun global is available at runtime
if (typeof Bun !== "undefined" && import.meta.main) {
  const port = parseInt(appEnv.PORT || "3003", 10);
  const hostname = appEnv.HOST || "0.0.0.0";

  // Inicializa providers OAuth
  const baseUrl = appEnv.API_BASE_URL || `http://${hostname}:${port}`;
  initializeProviders(baseUrl);
  logger.info("OAuth providers initialized");

  // Inicializa apenas a fila de emails (worker roda separadamente)
  const queue = initializeEmailQueue();
  if (!queue) {
    logger.warn('Email queue not initialized (Redis not available)');
  } else {
    logger.info('Email queue initialized (worker runs separately)');
  }

  // @ts-ignore - Bun.serve is available at runtime
  const server = Bun.serve({
    fetch: app.fetch,
    port,
    hostname,
  });

  logger.info(`🚀 Server running on http://${hostname}:${port}`);
  logger.info(`📊 BullBoard dashboard available at http://${hostname}:${port}/admin/queues`);

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    logger.info(`${signal} received, shutting down gracefully`);
    
    try {
      // Fecha apenas a fila (worker é independente)
      await closeEmailQueue();
      
      // Para o servidor
      server.stop();
      
      // Aguarda requisições em andamento completarem (timeout de 10s)
      await new Promise((resolve) => setTimeout(resolve, 10000));
      
      logger.info('Server stopped gracefully');
      process.exit(0);
    } catch (error) {
      logger.error({ error }, 'Error during shutdown');
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

export default app;
export type AppType = typeof app;
