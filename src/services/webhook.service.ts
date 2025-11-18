import { Client } from '@upstash/qstash';
import { logger } from '../utils/logger';

if (!process.env.QSTASH_URL || !process.env.QSTASH_TOKEN) {
  logger.warn('QStash not configured. Webhooks will be disabled.');
}

const qstash = process.env.QSTASH_URL && process.env.QSTASH_TOKEN
  ? new Client({
      token: process.env.QSTASH_TOKEN,
    })
  : null;

export interface WebhookPayload {
  event: 'lead.created';
  data: {
    leadId: string;
    email: string;
    name: string;
    productId?: string;
    source?: string;
    country?: string;
    currency?: string;
    originalPrice?: number;
    convertedPrice?: number;
    timestamp: string;
  };
}

/**
 * Envia webhook para URL configurada
 */
export async function sendWebhook(payload: WebhookPayload): Promise<boolean> {
  const webhookUrl = process.env.WEBHOOK_URL;
  
  if (!webhookUrl) {
    logger.debug('WEBHOOK_URL not configured, skipping webhook');
    return false;
  }

  if (!qstash) {
    logger.warn('QStash not configured, webhook not sent');
    return false;
  }

  try {
    // Usa QStash para garantir entrega (com retry automático)
    await qstash.publishJSON({
      url: webhookUrl,
      body: payload,
      retries: 3, // 3 tentativas
      headers: {
        'Content-Type': 'application/json',
      },
    });

    logger.info({ event: payload.event, leadId: payload.data.leadId }, 'Webhook sent successfully');
    return true;
  } catch (error) {
    logger.error({ error, payload }, 'Failed to send webhook');
    return false;
  }
}

