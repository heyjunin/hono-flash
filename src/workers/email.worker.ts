import { Worker } from 'bullmq';
import { createRedisConnection } from '../queue/redis-adapter';
import { logger } from '../utils/logger';
import { emailService } from '../services/email.service';
import type { EmailJobData } from '../queue/email.queue';

let emailWorker: Worker<EmailJobData> | null = null;

/**
 * Inicializa o worker de emails
 * Processa jobs da fila de emails
 */
export function initializeEmailWorker(): Worker<EmailJobData> | null {
  if (emailWorker) {
    return emailWorker;
  }

  const connection = createRedisConnection();
  if (!connection) {
    logger.warn('Email worker not initialized - Redis not available');
    return null;
  }

  try {
    emailWorker = new Worker<EmailJobData>(
      'email',
      async (job) => {
        const { type, options } = job.data;

        logger.info(
          { jobId: job.id, type, to: options.to },
          'Processing email job'
        );

        // Envia email diretamente (já está na fila, então pode ser síncrono aqui)
        const success = await emailService.sendDirect(options);

        if (!success) {
          throw new Error(`Failed to send ${type} email to ${options.to}`);
        }

        logger.info(
          { jobId: job.id, type, to: options.to },
          'Email sent successfully'
        );

        return { success: true };
      },
      {
        connection,
        concurrency: 5, // Processa até 5 emails simultaneamente
        limiter: {
          max: 10, // Máximo 10 emails
          duration: 60000, // Por minuto (para evitar spam)
        },
      }
    );

    emailWorker.on('completed', (job) => {
      logger.info(
        { jobId: job.id, type: job.data.type },
        'Email worker job completed'
      );
    });

    emailWorker.on('failed', (job, error) => {
      logger.error(
        {
          jobId: job?.id,
          type: job?.data.type,
          to: job?.data.options.to,
          error,
        },
        'Email worker job failed'
      );
    });

    emailWorker.on('error', (error) => {
      logger.error({ error }, 'Email worker error');
    });

    logger.info('Email worker initialized');
    return emailWorker;
  } catch (error) {
    logger.error({ error }, 'Failed to initialize email worker');
    return null;
  }
}

/**
 * Fecha o worker (graceful shutdown)
 */
export async function closeEmailWorker(): Promise<void> {
  if (emailWorker) {
    await emailWorker.close();
    emailWorker = null;
    logger.info('Email worker closed');
  }
}

