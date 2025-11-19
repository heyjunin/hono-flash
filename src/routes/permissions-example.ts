import { Hono } from "hono";
import {
  requireAuth,
  requireAdmin,
  requirePermission,
  requireRole,
} from "../middleware/auth";
import type { AppVariables, AuthType } from "../types";

/**
 * Exemplo de rotas demonstrando o uso do sistema de permissões
 * 
 * Demonstra como usar os middlewares de permissão:
 * - requireAuth: Exige autenticação
 * - requireAdmin: Exige role admin
 * - requirePermission: Exige permissão específica (resource:action)
 * - requireRole: Exige role específico
 */
export const permissionsExampleRoutes = new Hono<{
  Variables: AppVariables & AuthType;
}>()
  // Exemplo: Rota que requer autenticação
  .use("/me", requireAuth)
  .get("/me", (c) => {
    const user = c.get("user");
    return c.json({
      message: "Authenticated user info",
      user: {
        id: user?.id,
        email: user?.email,
        name: user?.name,
        role: (user as any)?.role,
      },
    });
  })
  // Exemplo: Rota que requer role admin
  .use("/admin-only", requireAdmin)
  .get("/admin-only", (c) => {
    return c.json({
      message: "This route requires admin role",
    });
  })
  // Exemplo: Rota que requer permissão específica (lead:create)
  .use("/leads/create", requirePermission("lead", "create"))
  .post("/leads/create", (c) => {
    return c.json({
      message: "You have permission to create leads",
    });
  })
  // Exemplo: Rota que requer permissão específica (lead:delete)
  .use("/leads/:id", requirePermission("lead", "delete"))
  .delete("/leads/:id", (c) => {
    const id = c.req.param("id");
    return c.json({
      message: `You have permission to delete lead ${id}`,
    });
  })
  // Exemplo: Rota que requer permissão específica (organization:create)
  .use("/organizations/create", requirePermission("organization", "create"))
  .post("/organizations/create", (c) => {
    return c.json({
      message: "You have permission to create organizations",
    });
  })
  // Exemplo: Rota que requer role moderator
  .use("/moderator-only", requireRole("moderator"))
  .get("/moderator-only", (c) => {
    return c.json({
      message: "This route requires moderator role",
    });
  })
  // Exemplo: Rota que requer role manager
  .use("/manager-only", requireRole("manager"))
  .get("/manager-only", (c) => {
    return c.json({
      message: "This route requires manager role",
    });
  })
  // Exemplo: Rota que requer permissão (user:list)
  .use("/users", requirePermission("user", "list"))
  .get("/users", (c) => {
    return c.json({
      message: "You have permission to list users",
    });
  });

export type PermissionsExampleRoutesType = typeof permissionsExampleRoutes;

