import { Hono } from "hono";
import { requireAuth, authMiddleware, requireAdmin } from "../middleware/auth";
import type { AppVariables, AuthType } from "../types";

/**
 * Exemplo de rotas protegidas usando autenticação customizada
 * 
 * Demonstra como usar os middlewares de autenticação:
 * - authMiddleware: Adiciona user/session ao contexto (opcional)
 * - requireAuth: Exige autenticação (bloqueia se não autenticado)
 * - requireAdmin: Exige autenticação + role de admin
 */
export const protectedExampleRoutes = new Hono<{
  Variables: AppVariables & AuthType;
}>()
  // Exemplo: Rota pública que mostra informações do usuário se autenticado
  .use("/me", authMiddleware)
  .get("/me", (c) => {
    const user = c.get("user");
    const session = c.get("session");

    if (!user) {
      return c.json({ message: "Not authenticated" }, 401);
    }

    return c.json({
      message: "Authenticated user",
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      session: session ? {
        id: session.id,
        expiresAt: session.expiresAt,
      } : null,
    });
  })
  // Exemplo: Rota protegida (requer autenticação)
  .use("/protected", requireAuth)
  .get("/protected", (c) => {
    const user = c.get("user");
    return c.json({
      message: "This is a protected route",
      userId: user?.id,
    });
  })
  // Exemplo: Rota admin (requer autenticação + admin)
  .use("/admin", requireAdmin)
  .get("/admin", (c) => {
    const user = c.get("user");
    return c.json({
      message: "This is an admin-only route",
      userId: user?.id,
    });
  });

export type ProtectedExampleRoutesType = typeof protectedExampleRoutes;

