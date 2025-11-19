import { and, asc, eq } from "drizzle-orm";
import type { Context, Next } from "hono";
import { HTTPException } from "hono/http-exception";
import { member, organization } from "../../auth-schema";
import { db } from "../db/client";
import type { AppVariables, AuthType, OrganizationType } from "../types";
import { ErrorCode } from "../utils/errorCodes";

/**
 * Middleware de organização
 * Detecta organização por:
 * 1. Header X-Organization-Id ou X-Organization-Slug (override)
 * 2. activeOrganizationId da sessão (padrão)
 * 3. Primeira organização do usuário (fallback)
 */
export async function organizationMiddleware(
  c: Context<{ Variables: AppVariables & AuthType & OrganizationType }>,
  next: Next
) {
  const user = c.get("user");
  const session = c.get("session");

  // Se não está autenticado, não tem organização
  if (!user || !session) {
    c.set("organizationId", null);
    c.set("organization", null);
    await next();
    return;
  }

  let organizationId: string | null = null;
  let orgSlug: string | null = null;

  // 1. Tenta header (override)
  const headerOrgId = c.req.header("X-Organization-Id");
  const headerOrgSlug = c.req.header("X-Organization-Slug");

  if (headerOrgId) {
    organizationId = headerOrgId;
  } else if (headerOrgSlug) {
    orgSlug = headerOrgSlug;
  } else if (session.activeOrganizationId) {
    // 2. Usa organização ativa da sessão
    organizationId = session.activeOrganizationId;
  }

  // Busca organização
  let org = null;
  if (organizationId) {
    const orgs = await db
      .select({
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
      })
      .from(organization)
      .where(eq(organization.id, organizationId))
      .limit(1);

    if (orgs.length > 0) {
      org = orgs[0];
    }
  } else if (orgSlug) {
    const orgs = await db
      .select({
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
      })
      .from(organization)
      .where(eq(organization.slug, orgSlug))
      .limit(1);

    if (orgs.length > 0) {
      org = orgs[0];
      organizationId = org.id;
    }
  }

  // Se não encontrou, tenta primeira organização do usuário (fallback)
  if (!org) {
    const userMembers = await db
      .select({
        organizationId: member.organizationId,
      })
      .from(member)
      .where(eq(member.userId, user.id))
      .orderBy(asc(member.createdAt))
      .limit(1);

    if (userMembers.length > 0) {
      organizationId = userMembers[0].organizationId;
      const orgs = await db
        .select({
          id: organization.id,
          name: organization.name,
          slug: organization.slug,
        })
        .from(organization)
        .where(eq(organization.id, organizationId))
        .limit(1);

      if (orgs.length > 0) {
        org = orgs[0];
      }
    }
  }

  // Valida acesso se encontrou organização
  if (org && organizationId) {
    const hasAccess = await db
      .select()
      .from(member)
      .where(
        and(
          eq(member.organizationId, organizationId),
          eq(member.userId, user.id)
        )
      )
      .limit(1);

    if (hasAccess.length === 0) {
      throw new HTTPException(403, {
        message: "Access denied to organization",
        cause: { code: ErrorCode.FORBIDDEN },
      });
    }
  }

  // Define no contexto
  c.set("organizationId", organizationId);
  c.set("organization", org);

  await next();
}

/**
 * Middleware que exige organização
 * Deve ser usado após organizationMiddleware
 */
export async function requireOrganization(
  c: Context<{ Variables: AppVariables & AuthType & OrganizationType }>,
  next: Next
) {
  const organizationId = c.get("organizationId");

  if (!organizationId) {
    throw new HTTPException(400, {
      message: "Organization context required",
      cause: { code: ErrorCode.BAD_REQUEST },
    });
  }

  await next();
}
