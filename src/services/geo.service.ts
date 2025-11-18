import { db } from '../db/client';
import { countries, currencies, states, cities } from '../db/schema';
import { eq } from 'drizzle-orm';
import { logger } from '../utils/logger';
import { fetchWithTimeout } from '../utils/timeout';
import { retryWithBackoff } from '../utils/retry';
import { redis } from '../cache/redis';
import type { GeoLocationResult } from '../types';

export class GeoService {
  /**
   * Detecta geolocalização do usuário via IP ou headers
   */
  async detectLocation(request: Request): Promise<GeoLocationResult | null> {
    try {
      // Tenta usar Cloudflare headers primeiro (se disponível)
      const cfCountry = request.headers.get('CF-IPCountry');
      if (cfCountry && cfCountry !== 'XX') {
        return await this.getLocationByCountryCode(cfCountry);
      }

      // Fallback: tenta pegar IP do request
      const ip = this.getClientIP(request);
      if (ip) {
        return await this.detectLocationByIP(ip);
      }

      logger.warn('Could not detect location: no IP or CF headers');
      return null;
    } catch (error) {
      logger.error({ error }, 'Error detecting location');
      return null;
    }
  }

  /**
   * Obtém localização por código de país
   */
  async getLocationByCountryCode(countryCode: string): Promise<GeoLocationResult | null> {
    try {
      const country = await db.query.countries.findFirst({
        where: eq(countries.code, countryCode.toUpperCase()),
        with: {
          defaultCurrency: true,
        },
      });

      if (!country || !country.defaultCurrency) {
        logger.warn({ countryCode }, 'Country or default currency not found');
        return null;
      }

      return {
        country: {
          code: country.code,
          name: country.name,
        },
        currency: {
          code: country.defaultCurrency.code,
          symbol: country.defaultCurrency.symbol,
        },
      };
    } catch (error) {
      logger.error({ error, countryCode }, 'Error getting location by country code');
      return null;
    }
  }

  /**
   * Detecta localização por IP usando serviço externo
   */
  private async detectLocationByIP(ip: string): Promise<GeoLocationResult | null> {
    try {
      // Verifica cache primeiro
      const cacheKey = `geo:ip:${ip}`;
      const cached = await redis.get<GeoLocationResult>(cacheKey);
      if (cached) {
        logger.debug({ ip }, 'Location found in cache');
        return cached;
      }

      // Usando ipapi.co (gratuito, 1000 req/dia)
      // Alternativas: ip-api.com, ipgeolocation.io
      const data = await retryWithBackoff(async () => {
        const response = await fetchWithTimeout(
          `https://ipapi.co/${ip}/json/`,
          {
            headers: {
              'User-Agent': 'Hono-Microservice/1.0',
            },
          },
          5000
        );

        if (!response.ok) {
          throw new Error(`IP API returned ${response.status}`);
        }

        const data = await response.json();

        if (data.error) {
          throw new Error(data.reason || 'IP API error');
        }

        return data;
      });

      // Busca país no banco
      const countryCode = data.country_code;
      if (!countryCode) {
        return null;
      }

      const location = await this.getLocationByCountryCode(countryCode);
      
      // Cacheia o resultado por 1 hora
      if (location) {
        await redis.set(cacheKey, location, { ex: 3600 });
      }

      return location;
    } catch (error) {
      logger.error({ error, ip }, 'Error detecting location by IP');
      return null;
    }
  }

  /**
   * Extrai IP do cliente do request
   */
  private getClientIP(request: Request): string | null {
    // Cloudflare
    const cfConnectingIP = request.headers.get('CF-Connecting-IP');
    if (cfConnectingIP) return cfConnectingIP;

    // X-Forwarded-For (pode ter múltiplos IPs, pega o primeiro)
    const xForwardedFor = request.headers.get('X-Forwarded-For');
    if (xForwardedFor) {
      return xForwardedFor.split(',')[0].trim();
    }

    // X-Real-IP
    const xRealIP = request.headers.get('X-Real-IP');
    if (xRealIP) return xRealIP;

    return null;
  }

  /**
   * Busca país por ID
   */
  async getCountryById(countryId: string) {
    return await db.query.countries.findFirst({
      where: eq(countries.id, countryId),
      with: {
        defaultCurrency: true,
      },
    });
  }

  /**
   * Busca moeda por código
   */
  async getCurrencyByCode(code: string) {
    return await db.query.currencies.findFirst({
      where: eq(currencies.code, code.toUpperCase()),
    });
  }
}

export const geoService = new GeoService();

