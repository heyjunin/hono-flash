import { Queue } from "bullmq";
import type { EmailOptions } from "../services/email.service";
import { logger } from "../utils/logger";
import { withTimeout } from "../utils/timeout";
import { createRedisConnection } from "./redis-adapter";

export interface EmailJobData {
  type: "verification" | "password-reset";
  options: EmailOptions;
}

let emailQueue: Queue<EmailJobData> | null = null;

/**
 * Inicializa a fila de emails
 * Retorna null se Redis não estiver disponível
 */
export function initializeEmailQueue(): Queue<EmailJobData> | null {
  if (emailQueue) {
    return emailQueue;
  }

  const connection = createRedisConnection();
  if (!connection) {
    logger.warn("Email queue not initialized - Redis not available");
    return null;
  }

  try {
    emailQueue = new Queue<EmailJobData>("email", {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 2000, // 2s, 4s, 8s
        },
        removeOnComplete: {
          age: 24 * 3600, // Mantém jobs completos por 24 horas
          count: 1000, // Mantém últimos 1000 jobs
        },
        removeOnFail: {
          age: 7 * 24 * 3600, // Mantém jobs falhados por 7 dias
        },
      },
    });

    emailQueue.on("error", (error) => {
      logger.error({ error }, "Email queue error");
    });

    emailQueue.on("waiting", (job: any) => {
      logger.debug({ jobId: job.id }, "Email job waiting");
    });

    emailQueue.on("active" as any, (job: any) => {
      logger.debug({ jobId: job.id, type: job.data.type }, "Email job started");
    });

    emailQueue.on("completed" as any, (job: any) => {
      logger.info(
        { jobId: job.id, type: job.data.type },
        "Email job completed"
      );
    });

    emailQueue.on("failed" as any, (job: any, error: any) => {
      logger.error(
        { jobId: job?.id, type: job?.data.type, error },
        "Email job failed"
      );
    });

    logger.info("Email queue initialized");
    return emailQueue;
  } catch (error) {
    logger.error({ error }, "Failed to initialize email queue");
    return null;
  }
}

/**
 * Obtém a instância da fila de emails
 */
export function getEmailQueue(): Queue<EmailJobData> | null {
  if (!emailQueue) {
    return initializeEmailQueue();
  }
  return emailQueue;
}

/**
 * Adiciona um job de email à fila
 */
export async function queueEmail(
  type: "verification" | "password-reset",
  options: EmailOptions
): Promise<void> {
  const queue = getEmailQueue();
  if (!queue) {
    logger.warn("Email queue not available, email will not be sent");
    throw new Error("Email queue not available");
  }

  try {
    // Adiciona timeout de 2 segundos para evitar que a operação trave
    // quando Redis não está disponível (ex: em testes)
    await withTimeout(
      queue.add(`${type}-email`, {
        type,
        options,
      }),
      2000, // 2 segundos
      "Email queue operation timed out"
    );
    logger.debug({ type, to: options.to }, "Email job added to queue");
  } catch (error) {
    logger.error({ error, type, to: options.to }, "Failed to queue email");
    throw error;
  }
}

/**
 * Fecha a conexão da fila (graceful shutdown)
 */
export async function closeEmailQueue(): Promise<void> {
  if (emailQueue) {
    await emailQueue.close();
    emailQueue = null;
    logger.info("Email queue closed");
  }
}
