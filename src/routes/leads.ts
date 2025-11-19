import { Hono } from "hono";
import { bodySizeLimitMiddleware } from "../middleware/bodySizeLimit";
import { idempotencyMiddleware } from "../middleware/idempotency";
import { requireOrganization } from "../middleware/organization";
import { leadsService } from "../services/leads.service";
import {
  leadSchema,
  leadsBatchSchema,
  leadsQuerySchema,
} from "../utils/validation";
import type { AppVariables, AuthType, OrganizationType } from "../types";

export const leadsRoutes = new Hono<{
  Variables: AppVariables & AuthType & OrganizationType;
}>()
  .use("/", idempotencyMiddleware)
  .use("/", bodySizeLimitMiddleware(1024 * 1024)) // 1MB para leads
  // POST / - Criação pública (permite captura de leads sem autenticação)
  .post("/", async (c) => {
    const body = await c.req.json();
    const validated = leadSchema.parse(body);

    // Adiciona source se não foi informado (pega do referer)
    const source = validated.source || c.req.header("referer") || "unknown";

    // Se autenticado, usa organizationId do contexto, senão null
    const organizationId = c.get("organizationId") || null;

    const result = await leadsService.createLead(
      { ...validated, source },
      c.req.raw,
      organizationId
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

    // Se autenticado, usa organizationId do contexto, senão null
    const organizationId = c.get("organizationId") || null;

    const result = await leadsService.createLeadsBatch(
      { leads: leadsWithSource },
      c.req.raw,
      organizationId
    );

    return c.json(result, 201);
  })
  // GET / - Listagem protegida (requer organização)
  .use("/", requireOrganization)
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

    const organizationId = c.get("organizationId");

    const result = await leadsService.listLeads(query, organizationId);

    return c.json({
      leads: result.data,
      pagination: result.pagination,
    });
  });

export type LeadsRoutesType = typeof leadsRoutes;
