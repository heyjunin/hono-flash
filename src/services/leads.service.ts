import { createHash } from "crypto";
import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { redis } from "../cache/redis";
import { db } from "../db/client";
import { countries, leads } from "../db/schema";
import type { LeadResponse, PaginatedResponse } from "../types";
import { ErrorCode } from "../utils/errorCodes";
import { AppError } from "../utils/errors";
import { logger } from "../utils/logger";
import type {
  LeadInput,
  LeadsBatchInput,
  LeadsQueryInput,
} from "../utils/validation";
import { currencyService } from "./currency.service";
import { geoService } from "./geo.service";
import { sendWebhook } from "./webhook.service";

export class LeadsService {
  /**
   * Verifica se já existe um lead duplicado (mesmo email nas últimas 5 minutos)
   */
  private async checkDuplicateLead(email: string): Promise<string | null> {
    const emailHash = createHash("sha256")
      .update(email.toLowerCase())
      .digest("hex");
    const now = Date.now();
    const fiveMinutesAgo = now - 5 * 60 * 1000;

    // Busca no Redis primeiro (mais rápido)
    const cacheKey = `lead:email:${emailHash}`;
    const cachedLeadId = await redis.get<string>(cacheKey);

    if (cachedLeadId) {
      // Verifica se o lead ainda está dentro da janela de 5 minutos
      const lead = await db.query.leads.findFirst({
        where: eq(leads.id, cachedLeadId),
        columns: { id: true, createdAt: true },
      });

      if (lead && new Date(lead.createdAt).getTime() > fiveMinutesAgo) {
        return lead.id;
      }
    }

    // Busca no banco de dados
    const recentLead = await db.query.leads.findFirst({
      where: and(
        eq(leads.email, email.toLowerCase()),
        gte(leads.createdAt, new Date(fiveMinutesAgo))
      ),
      columns: { id: true },
      orderBy: desc(leads.createdAt),
    });

    if (recentLead) {
      // Cacheia o resultado
      await redis.set(cacheKey, recentLead.id, { ex: 300 }); // 5 minutos
      return recentLead.id;
    }

    return null;
  }

  /**
   * Cria um novo lead
   */
  async createLead(
    data: LeadInput,
    request: Request,
    organizationId?: string | null
  ): Promise<LeadResponse> {
    try {
      // Verifica duplicatas
      const duplicateLeadId = await this.checkDuplicateLead(data.email);
      if (duplicateLeadId) {
        throw new AppError(
          "A lead with this email was created recently",
          409,
          ErrorCode.DUPLICATE_LEAD
        );
      }

      // Detecta geolocalização
      const location = await geoService.detectLocation(request);

      let countryId: string | undefined;
      let currencyId: string | undefined;
      let convertedPrice: number | undefined;
      let convertedCurrencyId: string | undefined;

      if (location) {
        // Busca IDs no banco
        const country = await geoService.getCountryById(location.country.code);
        if (country) {
          countryId = country.id;
        }

        const currency = await geoService.getCurrencyByCode(
          location.currency.code
        );
        if (currency) {
          currencyId = currency.id;
        }

        // Se tem preço original e moeda diferente, converte
        // (assumindo que o preço original vem em BRL por padrão)
        if (data.metadata?.originalPrice && location.currency.code !== "BRL") {
          try {
            const originalPrice =
              typeof data.metadata.originalPrice === "number"
                ? data.metadata.originalPrice
                : parseFloat(String(data.metadata.originalPrice));

            if (!isNaN(originalPrice)) {
              try {
                const conversion = await currencyService.convert(
                  originalPrice,
                  "BRL",
                  location.currency.code
                );
                convertedPrice = conversion.converted.amount;
                convertedCurrencyId = currencyId;
              } catch (error) {
                // Se a conversão falhar (ex: moeda não encontrada), apenas loga e continua
                logger.warn(
                  { error, currency: location.currency.code },
                  "Failed to convert price for lead"
                );
              }
            }
          } catch (error) {
            logger.warn({ error }, "Failed to convert price for lead");
          }
        }
      }

      // Insere no banco
      const [lead] = await db
        .insert(leads)
        .values({
          name: data.name,
          email: data.email,
          phone: data.phone,
          productId: data.productId,
          source: data.source,
          organizationId: organizationId || null,
          countryId,
          currencyId,
          originalPrice: data.metadata?.originalPrice
            ? String(data.metadata.originalPrice)
            : undefined,
          convertedPrice: convertedPrice ? String(convertedPrice) : undefined,
          convertedCurrencyId,
          metadata: data.metadata,
          userLocation: location
            ? {
                country: location.country,
                currency: location.currency,
                state: location.state,
                city: location.city,
              }
            : undefined,
        })
        .returning();

      logger.info(
        { leadId: lead.id, email: data.email },
        "Lead created successfully"
      );

      // Cacheia o lead no Redis para verificação de duplicatas
      const emailHash = createHash("sha256")
        .update(data.email.toLowerCase())
        .digest("hex");
      const cacheKey = `lead:email:${emailHash}`;
      await redis.set(cacheKey, lead.id, { ex: 300 }); // 5 minutos

      // Envia webhook de forma assíncrona (não bloqueia a resposta)
      sendWebhook({
        event: "lead.created",
        data: {
          leadId: lead.id,
          email: data.email,
          name: data.name,
          productId: data.productId,
          source: data.source,
          country: location?.country.code,
          currency: location?.currency.code,
          originalPrice: data.metadata?.originalPrice
            ? typeof data.metadata.originalPrice === "number"
              ? data.metadata.originalPrice
              : parseFloat(String(data.metadata.originalPrice))
            : undefined,
          convertedPrice,
          timestamp: new Date().toISOString(),
        },
      }).catch((error) => {
        logger.error(
          { error, leadId: lead.id },
          "Failed to send webhook (non-blocking)"
        );
      });

      return {
        id: lead.id,
        success: true,
        message: "Lead created successfully",
      };
    } catch (error) {
      logger.error({ error, data }, "Error creating lead");
      throw error;
    }
  }

  /**
   * Lista leads com filtros, ordenação e paginação
   */
  async listLeads(
    query: LeadsQueryInput,
    organizationId?: string | null
  ): Promise<PaginatedResponse<any>> {
    const {
      limit,
      offset,
      countryCode,
      productId,
      email,
      dateFrom,
      dateTo,
      sortBy,
      sortOrder,
    } = query;

    // Constrói condições where
    const conditions = [];

    // Filtra por organização se fornecido
    if (organizationId) {
      conditions.push(eq(leads.organizationId, organizationId));
    }

    if (countryCode) {
      // Busca countryId pelo código
      const country = await db.query.countries.findFirst({
        where: eq(countries.code, countryCode),
      });
      if (country) {
        conditions.push(eq(leads.countryId, country.id));
      }
    }

    if (productId) {
      conditions.push(eq(leads.productId, productId));
    }

    if (email) {
      conditions.push(eq(leads.email, email));
    }

    if (dateFrom) {
      conditions.push(gte(leads.createdAt, new Date(dateFrom)));
    }

    if (dateTo) {
      conditions.push(lte(leads.createdAt, new Date(dateTo)));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Calcula total de registros
    const totalResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(leads)
      .where(whereClause);

    const total = Number(totalResult[0]?.count || 0);

    // Constrói ordenação dinâmica
    let orderByClause;
    if (sortBy === "createdAt") {
      orderByClause =
        sortOrder === "asc" ? asc(leads.createdAt) : desc(leads.createdAt);
    } else if (sortBy === "email") {
      orderByClause =
        sortOrder === "asc" ? asc(leads.email) : desc(leads.email);
    } else if (sortBy === "name") {
      orderByClause = sortOrder === "asc" ? asc(leads.name) : desc(leads.name);
    } else {
      orderByClause = desc(leads.createdAt); // default
    }

    // Busca leads com paginação usando select para ter controle sobre orderBy
    const leadsData = await db
      .select()
      .from(leads)
      .where(whereClause)
      .orderBy(orderByClause)
      .limit(limit)
      .offset(offset);

    // Busca relacionamentos (country, currency) para cada lead
    const leadsWithRelations = await Promise.all(
      leadsData.map(async (lead) => {
        const country = lead.countryId
          ? await db.query.countries.findFirst({
              where: eq(countries.id, lead.countryId),
            })
          : null;

        // Busca currency se necessário (pode ser adicionado depois)
        return {
          ...lead,
          country,
        };
      })
    );

    // Calcula metadados de paginação
    const page = Math.floor(offset / limit) + 1;
    const totalPages = Math.ceil(total / limit);
    const hasNext = page < totalPages;
    const hasPrev = page > 1;

    return {
      data: leadsWithRelations,
      pagination: {
        total,
        page,
        perPage: limit,
        totalPages,
        hasNext,
        hasPrev,
      },
    };
  }

  /**
   * Cria múltiplos leads em lote
   */
  async createLeadsBatch(
    data: LeadsBatchInput,
    request: Request,
    organizationId?: string | null
  ): Promise<{
    results: Array<{ success: boolean; lead?: LeadResponse; error?: string }>;
  }> {
    const results = [];

    // Processa cada lead individualmente com validação
    for (const leadData of data.leads) {
      try {
        const result = await this.createLead(leadData, request, organizationId);
        results.push({
          success: true,
          lead: result,
        });
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        results.push({
          success: false,
          error: errorMessage,
        });
      }
    }

    return { results };
  }
}

export const leadsService = new LeadsService();
