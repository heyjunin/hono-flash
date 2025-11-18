import { Hono } from "hono";
import { bodySizeLimitMiddleware } from "../middleware/bodySizeLimit";
import { cacheHeadersMiddleware } from "../middleware/cache";
import { currencyService } from "../services/currency.service";
import { geoService } from "../services/geo.service";
import { logger } from "../utils/logger";
import { currencyConvertSchema } from "../utils/validation";

export const currencyRoutes = new Hono()
  .use("/convert", cacheHeadersMiddleware(300)) // 5 minutos
  .use("/convert", bodySizeLimitMiddleware(10 * 1024)) // 10KB para currency
  .post("/convert", async (c) => {
    const body = await c.req.json();
    const validated = currencyConvertSchema.parse(body);

    // Se toCurrency não foi informado, detecta automaticamente
    let targetCurrency = validated.toCurrency;
    if (!targetCurrency) {
      const location = await geoService.detectLocation(c.req.raw);
      if (location) {
        targetCurrency = location.currency.code;
      } else {
        // Fallback: usa USD se não conseguir detectar
        targetCurrency = "USD";
      }
    }

    const result = await currencyService.convert(
      validated.amount,
      validated.fromCurrency,
      targetCurrency
    );

    logger.info(
      {
        from: validated.fromCurrency,
        to: targetCurrency,
        amount: validated.amount,
      },
      "Currency conversion completed"
    );

    return c.json(result);
  });

export type CurrencyRoutesType = typeof currencyRoutes;
