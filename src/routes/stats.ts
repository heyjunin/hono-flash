import { Hono } from "hono";
import { cacheHeadersMiddleware } from "../middleware/cache";
import { etagMiddleware } from "../middleware/etag";
import { getStats } from "../services/stats.service";
import { statsQuerySchema } from "../utils/validation";

export const statsRoutes = new Hono()
  .use("*", cacheHeadersMiddleware(60)) // 1 minuto
  .use("*", etagMiddleware)
  .get("/", async (c) => {
    const query = statsQuerySchema.parse({
      hours: c.req.query("hours"),
    });

    const stats = await getStats(query.hours);
    return c.json(stats);
  });

export type StatsRoutesType = typeof statsRoutes;
