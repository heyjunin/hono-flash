import { db } from '../db/client';
import { leads, currencyRates, countries } from '../db/schema';
import { eq, desc, sql, gte } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { neon } from '@neondatabase/serverless';

export interface StatsResult {
  period: string;
  leads: {
    total: number;
    byCountry: Array<{ country: string; count: number }>;
    byProduct: Array<{ productId: string; count: number }>;
  };
  currency: {
    mostConverted: Array<{ pair: string; count: number }>;
  };
  timeRange: {
    from: string;
    to: string;
  };
}

/**
 * Obtém estatísticas do sistema
 */
export async function getStats(hours: number = 24): Promise<StatsResult> {
  try {
    const now = new Date();
    const from = new Date(now.getTime() - hours * 60 * 60 * 1000);

    // Total de leads
    const totalLeads = await db
      .select({ count: sql<number>`count(*)` })
      .from(leads)
      .where(gte(leads.createdAt, from));

    // Leads por país
    const leadsByCountry = await db
      .select({
        country: countries.name,
        count: sql<number>`count(*)`,
      })
      .from(leads)
      .leftJoin(countries, eq(leads.countryId, countries.id))
      .where(gte(leads.createdAt, from))
      .groupBy(countries.name)
      .orderBy(desc(sql<number>`count(*)`))
      .limit(10);

    // Leads por produto
    const leadsByProduct = await db
      .select({
        productId: leads.productId,
        count: sql<number>`count(*)`,
      })
      .from(leads)
      .where(gte(leads.createdAt, from))
      .groupBy(leads.productId)
      .orderBy(desc(sql<number>`count(*)`))
      .limit(10);

    // Conversões de moeda mais comuns (últimas 24h de rates criadas)
    // Usa query SQL direta para evitar problemas com joins complexos
    const sqlClient = neon(process.env.DATABASE_URL!);
    const currencyConversionsResult = await sqlClient(
      `
        SELECT 
          c1.code as base,
          c2.code as target,
          COUNT(*)::int as count
        FROM currency_rates cr
        LEFT JOIN currencies c1 ON c1.id = cr.base_currency_id
        LEFT JOIN currencies c2 ON c2.id = cr.target_currency_id
        WHERE cr.fetched_at >= $1
        GROUP BY c1.code, c2.code
        ORDER BY count DESC
        LIMIT 10
      `,
      [from]
    );

    const currencyConversions = (Array.isArray(currencyConversionsResult) ? currencyConversionsResult : []).map((row: any) => ({
      base: row.base || 'UNK',
      target: row.target || 'UNK',
      count: Number(row.count) || 0,
    }));

    return {
      period: `${hours}h`,
      leads: {
        total: totalLeads[0]?.count || 0,
        byCountry: leadsByCountry.map((r) => ({
          country: r.country || 'Unknown',
          count: r.count,
        })),
        byProduct: leadsByProduct
          .filter((r) => r.productId)
          .map((r) => ({
            productId: r.productId!,
            count: r.count,
          })),
      },
      currency: {
        mostConverted: currencyConversions.map((r) => ({
          pair: `${r.base}-${r.target}`,
          count: r.count,
        })),
      },
      timeRange: {
        from: from.toISOString(),
        to: now.toISOString(),
      },
    };
  } catch (error) {
    logger.error({ error }, 'Error getting stats');
    throw error;
  }
}

