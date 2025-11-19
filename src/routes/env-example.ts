import { Hono } from "hono";
import { env, getRuntimeKey } from "hono/adapter";
import { logger } from "../utils/logger";

/**
 * Exemplo de rota mostrando como usar env() do Hono dentro de handlers
 * Esta é a forma recomendada quando você tem acesso ao contexto Hono
 */
export const envExampleRoutes = new Hono()
  .get("/env-example", (c) => {
    // Usando env() do Hono - funciona em todos os runtimes suportados
    const { PORT, HOST, NODE_ENV } = env<{
      PORT?: string;
      HOST?: string;
      NODE_ENV?: string;
    }>(c);

    // getRuntimeKey() retorna o identificador do runtime atual
    const runtime = getRuntimeKey();

    logger.info(
      {
        runtime,
        port: PORT,
        host: HOST,
        nodeEnv: NODE_ENV,
      },
      "Environment variables accessed via Hono env()"
    );

    return c.json({
      runtime,
      message: `Running on ${runtime} runtime`,
      env: {
        PORT: PORT || "not set",
        HOST: HOST || "not set",
        NODE_ENV: NODE_ENV || "not set",
      },
      note: "These values are retrieved using Hono's env() adapter, which works across different runtimes",
    });
  })
  .get("/runtime-info", (c) => {
    const runtime = getRuntimeKey();

    const runtimeInfo: Record<string, string> = {
      workerd: "Cloudflare Workers",
      deno: "Deno",
      bun: "Bun",
      node: "Node.js",
      "edge-light": "Vercel Edge Functions",
      fastly: "Fastly Compute",
      other: "Other/Unknown runtime",
    };

    return c.json({
      runtime,
      name: runtimeInfo[runtime] || runtimeInfo.other,
      description: `Current runtime: ${runtime}`,
      availableRuntimes: Object.keys(runtimeInfo),
    });
  });

export type EnvExampleRoutesType = typeof envExampleRoutes;

