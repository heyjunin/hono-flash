import { Hono } from "hono";
import { bodySizeLimitMiddleware } from "../middleware/bodySizeLimit";
import { idempotencyMiddleware } from "../middleware/idempotency";
import { leadsService } from "../services/leads.service";
import {
  leadSchema,
  leadsBatchSchema,
  leadsQuerySchema,
} from "../utils/validation";

export const leadsRoutes = new Hono()
  .use("/", idempotencyMiddleware)
  .use("/", bodySizeLimitMiddleware(1024 * 1024)) // 1MB para leads
  .post("/", async (c) => {
    const body = await c.req.json();
    const validated = leadSchema.parse(body);

    // Adiciona source se não foi informado (pega do referer)
    const source = validated.source || c.req.header("referer") || "unknown";

    const result = await leadsService.createLead(
      { ...validated, source },
      c.req.raw
    );

    return c.json(result, 201);
  })
  .post("/batch", async (c) => {
    const body = await c.req.json();
    const validated = leadsBatchSchema.parse(body);

    // Adiciona source para cada lead se não foi informado
    const source = c.req.header("referer") || "unknown";
    const leadsWithSource = validated.leads.map((lead) => ({
      ...lead,
      source: lead.source || source,
    }));

    const result = await leadsService.createLeadsBatch(
      { leads: leadsWithSource },
      c.req.raw
    );

    return c.json(result, 201);
  })
  .get("/", async (c) => {
    const query = leadsQuerySchema.parse({
      limit: c.req.query("limit"),
      offset: c.req.query("offset"),
      countryCode: c.req.query("countryCode"),
      productId: c.req.query("productId"),
      email: c.req.query("email"),
      dateFrom: c.req.query("dateFrom"),
      dateTo: c.req.query("dateTo"),
      sortBy: c.req.query("sortBy"),
      sortOrder: c.req.query("sortOrder"),
    });

    const result = await leadsService.listLeads(query);

    return c.json({
      leads: result.data,
      pagination: result.pagination,
    });
  });

export type LeadsRoutesType = typeof leadsRoutes;
