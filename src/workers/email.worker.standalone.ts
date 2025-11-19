// Carrega variáveis de ambiente primeiro
import "./config/env";

import { initializeEmailWorker, closeEmailWorker } from "./email.worker";
import { initializeEmailQueue, closeEmailQueue } from "../queue/email.queue";
import { logger } from "../utils/logger";

/**
 * Worker standalone para processar emails
 * Rode este arquivo separadamente da API para processar jobs da fila
 * 
 * Uso: bun run dev:worker ou bun src/workers/email.worker.standalone.ts
 */

async function startWorker() {
  logger.info("Starting email worker...");

  // Inicializa a fila (necessário para o worker funcionar)
  const queue = initializeEmailQueue();
  if (!queue) {
    logger.error("Failed to initialize email queue. Exiting.");
    process.exit(1);
  }

  // Inicializa o worker
  const worker = initializeEmailWorker();
  if (!worker) {
    logger.error("Failed to initialize email worker. Exiting.");
    await closeEmailQueue();
    process.exit(1);
  }

  logger.info("✅ Email worker started and ready to process jobs");

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    logger.info(`${signal} received, shutting down worker gracefully`);

    try {
      // Fecha worker e fila
      await closeEmailWorker();
      await closeEmailQueue();

      logger.info("Worker stopped gracefully");
      process.exit(0);
    } catch (error) {
      logger.error({ error }, "Error during worker shutdown");
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  // Log de status periódico
  setInterval(() => {
    logger.debug("Email worker is running and processing jobs");
  }, 60000); // A cada minuto
}

// Inicia o worker
startWorker().catch((error) => {
  logger.error({ error }, "Failed to start email worker");
  process.exit(1);
});

