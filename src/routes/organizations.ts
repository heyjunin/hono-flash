import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";
import { db } from "../db/client";
import { session, member, organization } from "../../auth-schema";
import { ErrorCode } from "../utils/errorCodes";
import type { AppVariables, AuthType, OrganizationType } from "../types";

export const organizationRoutes = new Hono<{
  Variables: AppVariables & AuthType & OrganizationType;
}>()
  .use("*", requireAuth)
  
  /**
   * GET /api/organizations
   * Lista organizações do usuário com role e status ativo
   */
  .get("/", async (c) => {
    const user = c.get("user");
    const sessionData = c.get("session");
    
    if (!user) {
      throw new HTTPException(401, {
        message: "Authentication required",
        cause: { code: ErrorCode.UNAUTHORIZED },
      });
    }

    const members = await db
      .select({
        organizationId: member.organizationId,
        role: member.role,
        orgId: organization.id,
        orgName: organization.name,
        orgSlug: organization.slug,
      })
      .from(member)
      .innerJoin(organization, eq(member.organizationId, organization.id))
      .where(eq(member.userId, user.id));

    const organizations = members.map((m) => ({
      id: m.orgId,
      name: m.orgName,
      slug: m.orgSlug,
      role: m.role,
      isActive: m.orgId === sessionData?.activeOrganizationId,
    }));

    return c.json({
      organizations,
    });
  })
  
  /**
   * POST /api/organizations/:id/switch
   * Troca organização ativa na sessão
   */
  .post("/:id/switch", async (c) => {
    const user = c.get("user");
    const sessionData = c.get("session");
    const orgId = c.req.param("id");

    if (!user || !sessionData) {
      throw new HTTPException(401, {
        message: "Authentication required",
        cause: { code: ErrorCode.UNAUTHORIZED },
      });
    }

    // Valida acesso
    const memberRecord = await db
      .select()
      .from(member)
      .where(
        and(
          eq(member.organizationId, orgId),
          eq(member.userId, user.id)
        )
      )
      .limit(1);

    if (memberRecord.length === 0) {
      throw new HTTPException(403, {
        message: "Access denied to organization",
        cause: { code: ErrorCode.FORBIDDEN },
      });
    }

    // Atualiza sessão
    await db
      .update(session)
      .set({ activeOrganizationId: orgId })
      .where(eq(session.id, sessionData.id));

    return c.json({
      message: "Organization switched successfully",
      organizationId: orgId,
    });
  });

export type OrganizationRoutesType = typeof organizationRoutes;

