import { Hono } from 'hono';
import { geoService } from '../services/geo.service';
import { logger } from '../utils/logger';
import { cacheHeadersMiddleware } from '../middleware/cache';
import { etagMiddleware } from '../middleware/etag';

export const geoRoutes = new Hono()
  .use('*', cacheHeadersMiddleware(3600)) // 1 hora
  .use('*', etagMiddleware)
  .get('/', async (c) => {
    const location = await geoService.detectLocation(c.req.raw);

    if (!location) {
      return c.json(
        {
          error: 'Could not detect location',
        },
        404
      );
    }

    logger.debug({ location }, 'Location detected');

    return c.json(location);
  });

export type GeoRoutesType = typeof geoRoutes;
