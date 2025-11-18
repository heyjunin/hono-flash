import { and, eq, gt } from "drizzle-orm";
import {
  getCachedRate,
  getValidCurrencies,
  setCachedRate,
  setValidCurrencies,
} from "../cache/redis";
import { db } from "../db/client";
import { currencies, currencyRates } from "../db/schema";
import type { CurrencyConversionResult } from "../types";
import { ErrorCode } from "../utils/errorCodes";
import { AppError } from "../utils/errors";
import { logger } from "../utils/logger";
import { retryWithBackoff } from "../utils/retry";
import { fetchWithTimeout } from "../utils/timeout";

export class CurrencyService {
  /**
   * Valida se as moedas existem no banco de dados
   */
  private async validateCurrencies(currencyCodes: string[]): Promise<void> {
    // Tenta buscar do cache primeiro
    const cachedValidCurrencies = await getValidCurrencies();

    if (cachedValidCurrencies) {
      // Valida contra cache
      for (const code of currencyCodes) {
        if (!cachedValidCurrencies.has(code.toUpperCase())) {
          throw new AppError(
            `Currency ${code.toUpperCase()} not found`,
            400,
            ErrorCode.CURRENCY_NOT_FOUND
          );
        }
      }
      return;
    }

    // Se não tem cache, busca do banco
    const validCurrencies = await db.query.currencies.findMany({
      columns: { code: true },
    });

    const validCodes = validCurrencies.map((c) => c.code.toUpperCase());

    // Cacheia lista de moedas válidas
    await setValidCurrencies(validCodes);

    // Valida
    for (const code of currencyCodes) {
      if (!validCodes.includes(code.toUpperCase())) {
        throw new AppError(
          `Currency ${code.toUpperCase()} not found`,
          400,
          ErrorCode.CURRENCY_NOT_FOUND
        );
      }
    }
  }

  /**
   * Converte valor entre moedas
   */
  async convert(
    amount: number,
    fromCurrency: string,
    toCurrency: string
  ): Promise<CurrencyConversionResult> {
    const from = fromCurrency.toUpperCase();
    const to = toCurrency.toUpperCase();

    // Valida se as moedas existem
    await this.validateCurrencies([from, to]);

    // Se as moedas são iguais, retorna o mesmo valor
    if (from === to) {
      return {
        original: { amount, currency: from },
        converted: { amount, currency: to },
        rate: 1,
        timestamp: new Date().toISOString(),
      };
    }

    const rate = await this.getExchangeRate(from, to);
    const convertedAmount = amount * rate;

    return {
      original: { amount, currency: from },
      converted: {
        amount: Number(convertedAmount.toFixed(2)),
        currency: to,
      },
      rate,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Obtém taxa de câmbio (com cache)
   */
  async getExchangeRate(
    baseCurrency: string,
    targetCurrency: string
  ): Promise<number> {
    const base = baseCurrency.toUpperCase();
    const target = targetCurrency.toUpperCase();

    // 1. Tenta buscar no cache Redis
    const cachedRate = await getCachedRate(base, target);
    if (cachedRate !== null) {
      logger.debug({ base, target, rate: cachedRate }, "Rate found in cache");
      return cachedRate;
    }

    // 2. Tenta buscar no banco de dados (não expirada)
    const dbRate = await this.getRateFromDB(base, target);
    if (dbRate) {
      logger.debug(
        { base, target, rate: dbRate.rate },
        "Rate found in database"
      );
      await setCachedRate(base, target, Number(dbRate.rate));
      return Number(dbRate.rate);
    }

    // 3. Busca na API externa
    const apiRate = await this.fetchRateFromAPI(base, target);
    if (apiRate) {
      // Salva no banco e cache
      await this.saveRateToDB(base, target, apiRate);
      await setCachedRate(base, target, apiRate);
      return apiRate;
    }

    throw new Error(`Could not fetch exchange rate for ${base} to ${target}`);
  }

  /**
   * Busca taxa no banco de dados (se não expirada)
   */
  private async getRateFromDB(baseCurrency: string, targetCurrency: string) {
    try {
      // Busca as moedas primeiro
      const base = await db.query.currencies.findFirst({
        where: eq(currencies.code, baseCurrency),
      });
      const target = await db.query.currencies.findFirst({
        where: eq(currencies.code, targetCurrency),
      });

      if (!base || !target) {
        return null;
      }

      // Busca rate não expirada
      const rate = await db.query.currencyRates.findFirst({
        where: and(
          eq(currencyRates.baseCurrencyId, base.id),
          eq(currencyRates.targetCurrencyId, target.id),
          gt(currencyRates.expiresAt, new Date())
        ),
        orderBy: (rates: any, { desc }: any) => [desc(rates.fetchedAt)],
      });

      return rate;
    } catch (error) {
      logger.error(
        { error, baseCurrency, targetCurrency },
        "Error getting rate from DB"
      );
      return null;
    }
  }

  /**
   * Busca taxa de API externa
   */
  private async fetchRateFromAPI(
    baseCurrency: string,
    targetCurrency: string
  ): Promise<number | null> {
    // Tenta AwesomeAPI primeiro (Brasil)
    if (baseCurrency === "USD" && targetCurrency === "BRL") {
      try {
        const rate = await this.fetchFromAwesomeAPI("USD", "BRL");
        if (rate) return rate;
      } catch (error) {
        logger.warn({ error }, "AwesomeAPI failed, trying fallback");
      }
    }

    // Fallback: ExchangeRate-API
    try {
      return await this.fetchFromExchangeRateAPI(baseCurrency, targetCurrency);
    } catch (error) {
      logger.error(
        { error, baseCurrency, targetCurrency },
        "All currency APIs failed"
      );
      return null;
    }
  }

  /**
   * Busca de AwesomeAPI (Brasil)
   */
  private async fetchFromAwesomeAPI(
    from: string,
    to: string
  ): Promise<number | null> {
    return await retryWithBackoff(async () => {
      const response = await fetchWithTimeout(
        `https://economia.awesomeapi.com.br/json/last/${from}-${to}`,
        {},
        5000
      );

      if (!response.ok) {
        throw new Error(`AwesomeAPI returned ${response.status}`);
      }

      const data = await response.json();
      const key = `${from}${to}`;
      const rate = data[key]?.bid;

      if (!rate) {
        throw new Error("Rate not found in AwesomeAPI response");
      }

      return parseFloat(rate);
    });
  }

  /**
   * Busca de ExchangeRate-API (fallback)
   */
  private async fetchFromExchangeRateAPI(
    base: string,
    target: string
  ): Promise<number | null> {
    return await retryWithBackoff(async () => {
      // ExchangeRate-API usa USD como base
      if (base === "USD") {
        const response = await fetchWithTimeout(
          `https://api.exchangerate-api.com/v4/latest/USD`,
          {},
          5000
        );

        if (!response.ok) {
          throw new Error(`ExchangeRate-API returned ${response.status}`);
        }

        const data = await response.json();
        const rate = data.rates[target];

        if (!rate) {
          throw new Error(`Rate for ${target} not found`);
        }

        return rate;
      }

      // Se base não é USD, precisa fazer conversão dupla
      const baseToUSD = await this.fetchFromExchangeRateAPI("USD", base);
      const usdToTarget = await this.fetchFromExchangeRateAPI("USD", target);

      if (!baseToUSD || !usdToTarget) {
        throw new Error("Failed to fetch conversion rates");
      }

      // 1 USD = X base, então 1 base = 1/X USD
      // 1 USD = Y target, então 1 base = Y/X target
      return usdToTarget / baseToUSD;
    });
  }

  /**
   * Salva taxa no banco de dados
   */
  private async saveRateToDB(
    baseCurrency: string,
    targetCurrency: string,
    rate: number,
    source: string = "api"
  ) {
    try {
      const base = await db.query.currencies.findFirst({
        where: eq(currencies.code, baseCurrency),
      });
      const target = await db.query.currencies.findFirst({
        where: eq(currencies.code, targetCurrency),
      });

      if (!base || !target) {
        logger.warn(
          { baseCurrency, targetCurrency },
          "Currencies not found in DB"
        );
        return;
      }

      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 1); // Expira em 1 hora

      await db.insert(currencyRates).values({
        baseCurrencyId: base.id,
        targetCurrencyId: target.id,
        rate: rate.toString(),
        source,
        expiresAt,
      });

      logger.info({ baseCurrency, targetCurrency, rate }, "Rate saved to DB");
    } catch (error) {
      logger.error({ error }, "Error saving rate to DB");
    }
  }
}

export const currencyService = new CurrencyService();
