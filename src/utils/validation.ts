import { z } from 'zod';
import { sanitizeEmail, sanitizePhone, sanitizeName, validateURL, validateISO4217, limitString } from './sanitize';

// Schema para conversão de moeda
export const currencyConvertSchema = z.object({
  productId: z.string().max(100).optional(),
  amount: z.number().positive().max(1000000), // Limite máximo
  fromCurrency: z.string().length(3).refine(validateISO4217, {
    message: 'Invalid ISO 4217 currency code',
  }),
  toCurrency: z.string().length(3).refine(validateISO4217, {
    message: 'Invalid ISO 4217 currency code',
  }).optional(), // Se não informado, detecta automaticamente
});

export type CurrencyConvertInput = z.infer<typeof currencyConvertSchema>;

// Schema para captura de leads
export const leadSchema = z.object({
  name: z.string()
    .min(2)
    .max(200)
    .transform(sanitizeName),
  email: z.string()
    .email()
    .max(255)
    .transform(sanitizeEmail),
  phone: z.string()
    .max(50)
    .transform((val) => val ? sanitizePhone(val) : val)
    .optional(),
  productId: z.string().max(100).optional(),
  source: z.string()
    .max(200)
    .refine((val) => !val || validateURL(val), {
      message: 'Invalid URL format',
    })
    .optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type LeadInput = z.infer<typeof leadSchema>;

// Schema para query params de leads (com filtros e ordenação)
export const leadsQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(1000).default(100),
  offset: z.coerce.number().min(0).default(0),
  countryCode: z.string().length(2).optional(),
  productId: z.string().max(100).optional(),
  email: z.string().email().optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  sortBy: z.enum(['createdAt', 'email', 'name']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type LeadsQueryInput = z.infer<typeof leadsQuerySchema>;

// Schema para query params de stats
export const statsQuerySchema = z.object({
  hours: z.coerce.number().min(1).max(720).default(24),
});

export type StatsQueryInput = z.infer<typeof statsQuerySchema>;

// Schema para batch de leads
export const leadsBatchSchema = z.object({
  leads: z.array(leadSchema).min(1).max(100),
});

export type LeadsBatchInput = z.infer<typeof leadsBatchSchema>;

