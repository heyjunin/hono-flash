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
import { currencyRoutes } from "./routes/currency";
import { docsRoutes } from "./routes/docs";
import { geoRoutes } from "./routes/geo";
import { leadsRoutes } from "./routes/leads";
import { statsRoutes } from "./routes/stats";
import { testRoutes } from "./routes/test";
import type { AppVariables } from "./types";
import { handleError } from "./utils/errors";
import { healthCheck } from "./utils/health";
import { logger } from "./utils/logger";

const app = new Hono<{ Variables: AppVariables }>()
  // Middleware de CORS
  .use(
    "*",
    cors({
      origin: process.env.ALLOWED_ORIGINS?.split(",") || ["*"],
      allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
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
  const port = parseInt(process.env.PORT || "3003", 10);
  const hostname = process.env.HOST || "0.0.0.0";

  // @ts-ignore - Bun.serve is available at runtime
  const server = Bun.serve({
    fetch: app.fetch,
    port,
    hostname,
  });

  logger.info(`🚀 Server running on http://${hostname}:${port}`);

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    logger.info(`${signal} received, shutting down gracefully`);
    
    try {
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
