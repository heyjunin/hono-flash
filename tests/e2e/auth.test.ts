import { beforeAll, describe, expect, it } from "bun:test";
import app from "../../src/index";
import {
  getAuthHeaders,
  getSession,
  signInUser,
  signOutUser,
} from "../helpers/auth";

/**
 * Helper para fazer requisições HTTP usando o app do Hono
 */
async function makeRequest(
  path: string,
  options: {
    method?: string;
    headers?: HeadersInit;
    body?: string;
  } = {}
): Promise<Response> {
  const url = new URL(path, "http://localhost");
  const request = new Request(url.toString(), {
    method: options.method || "GET",
    headers: options.headers,
    body: options.body,
  });

  return app.fetch(request);
}

describe("Auth & Permissions API", () => {
  // Sessões de diferentes roles para uso nos testes
  let adminSession: string;
  let moderatorSession: string;
  let managerSession: string;
  let userSession: string;

  beforeAll(async () => {
    // Autenticar usuários de diferentes roles usando os seeders
    adminSession = await signInUser("admin@example.com", "admin123");
    moderatorSession = await signInUser("moderator@example.com", "mod123");
    managerSession = await signInUser("manager@example.com", "mgr123");
    userSession = await signInUser("user1@example.com", "user123");
  });

  describe("Authentication", () => {
    it("should sign in with valid credentials", async () => {
      const token = await signInUser("admin@example.com", "admin123");
      expect(token).toBeDefined();
      expect(token.length).toBeGreaterThan(0);
      // Token JWT deve ter pelo menos 3 partes separadas por ponto
      expect(token.split(".").length).toBe(3);
    });

    it("should fail to sign in with invalid credentials", async () => {
      const res = await makeRequest("/api/auth/sign-in", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "admin@example.com",
          password: "wrong-password",
        }),
      });

      expect(res.status).toBe(401);
    });

    it("should get current session when authenticated", async () => {
      const session = await getSession(adminSession);
      expect(session).toBeDefined();
      expect(session).not.toBeNull();
      expect(session).toHaveProperty("user");
      expect(session.user).toHaveProperty("email", "admin@example.com");
      expect(session).toHaveProperty("session");
      expect(session.session).toHaveProperty("activeOrganizationId");
      // activeOrganizationId pode ser null se não houver organização ativa
      expect(typeof session.session.activeOrganizationId === "string" || session.session.activeOrganizationId === null).toBe(true);
    });

    it("should sign out successfully", async () => {
      const tempToken = await signInUser("user1@example.com", "user123");
      await signOutUser(tempToken);

      // Após sign out, a sessão não deve ser válida
      const session = await getSession(tempToken);
      expect(session).toBeNull();
    });
  });

  describe("Role-based access", () => {
    it("should allow admin to access admin-only route", async () => {
      const res = await makeRequest("/api/v1/permissions/admin-only", {
        method: "GET",
        headers: getAuthHeaders(adminSession),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty("message");
      expect(data.message).toContain("admin");
    });

    it("should deny non-admin users from admin-only route", async () => {
      const res = await makeRequest("/api/v1/permissions/admin-only", {
        method: "GET",
        headers: getAuthHeaders(userSession),
      });

      expect(res.status).toBe(403);
    });

    it("should allow moderator to access moderator-only route", async () => {
      const res = await makeRequest("/api/v1/permissions/moderator-only", {
        method: "GET",
        headers: getAuthHeaders(moderatorSession),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty("message");
      expect(data.message).toContain("moderator");
    });

    it("should deny non-moderator users from moderator-only route", async () => {
      const res = await makeRequest("/api/v1/permissions/moderator-only", {
        method: "GET",
        headers: getAuthHeaders(userSession),
      });

      expect(res.status).toBe(403);
    });

    it("should allow manager to access manager-only route", async () => {
      const res = await makeRequest("/api/v1/permissions/manager-only", {
        method: "GET",
        headers: getAuthHeaders(managerSession),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty("message");
      expect(data.message).toContain("manager");
    });

    it("should deny non-manager users from manager-only route", async () => {
      const res = await makeRequest("/api/v1/permissions/manager-only", {
        method: "GET",
        headers: getAuthHeaders(userSession),
      });

      expect(res.status).toBe(403);
    });
  });

  describe("Permission-based access", () => {
    it("should allow users with lead:create permission to create leads", async () => {
      // Admin, moderator e manager têm permissão lead:create
      const res = await makeRequest("/api/v1/permissions/leads/create", {
        method: "POST",
        headers: {
          ...getAuthHeaders(adminSession),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty("message");
      expect(data.message).toContain("create leads");
    });

    it("should allow moderator to create leads (has lead:create)", async () => {
      const res = await makeRequest("/api/v1/permissions/leads/create", {
        method: "POST",
        headers: {
          ...getAuthHeaders(moderatorSession),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });

      expect(res.status).toBe(200);
    });

    it("should allow manager to create leads (has lead:create)", async () => {
      const res = await makeRequest("/api/v1/permissions/leads/create", {
        method: "POST",
        headers: {
          ...getAuthHeaders(managerSession),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });

      expect(res.status).toBe(200);
    });

    it("should deny users without lead:create permission", async () => {
      // User role só tem lead:read, não lead:create
      const res = await makeRequest("/api/v1/permissions/leads/create", {
        method: "POST",
        headers: {
          ...getAuthHeaders(userSession),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });

      expect(res.status).toBe(403);
    });

    it("should allow users with lead:delete permission to delete leads", async () => {
      // Admin e moderator têm permissão lead:delete
      const res = await makeRequest("/api/v1/permissions/leads/test-id", {
        method: "DELETE",
        headers: getAuthHeaders(adminSession),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty("message");
      expect(data.message).toContain("delete lead");
    });

    it("should deny users without lead:delete permission", async () => {
      // Manager não tem permissão lead:delete
      const res = await makeRequest("/api/v1/permissions/leads/test-id", {
        method: "DELETE",
        headers: getAuthHeaders(managerSession),
      });

      expect(res.status).toBe(403);
    });

    it("should allow users with organization:create permission to create organizations", async () => {
      // Admin, moderator e manager têm permissão organization:create
      const res = await makeRequest(
        "/api/v1/permissions/organizations/create",
        {
          method: "POST",
          headers: {
            ...getAuthHeaders(adminSession),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        }
      );

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty("message");
      expect(data.message).toContain("create organizations");
    });

    it("should allow users with user:list permission to list users", async () => {
      // Admin e manager têm permissão user:list
      const res = await makeRequest("/api/v1/permissions/users", {
        method: "GET",
        headers: getAuthHeaders(adminSession),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty("message");
      expect(data.message).toContain("list users");
    });

    it("should deny users without user:list permission", async () => {
      // Moderator não tem permissão user:list
      const res = await makeRequest("/api/v1/permissions/users", {
        method: "GET",
        headers: getAuthHeaders(moderatorSession),
      });

      expect(res.status).toBe(403);
    });
  });

  describe("Access denied", () => {
    it("should deny unauthenticated users from protected routes", async () => {
      const res = await makeRequest("/api/v1/permissions/me", {
        method: "GET",
      });

      expect(res.status).toBe(401);
    });

    it("should allow authenticated users to access /me route", async () => {
      const res = await makeRequest("/api/v1/permissions/me", {
        method: "GET",
        headers: getAuthHeaders(userSession),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty("user");
      expect(data.user).toHaveProperty("email", "user1@example.com");
    });

    it("should deny user role from accessing admin routes", async () => {
      const res = await makeRequest("/api/v1/permissions/admin-only", {
        method: "GET",
        headers: getAuthHeaders(userSession),
      });

      expect(res.status).toBe(403);
    });

    it("should deny manager from accessing moderator routes", async () => {
      const res = await makeRequest("/api/v1/permissions/moderator-only", {
        method: "GET",
        headers: getAuthHeaders(managerSession),
      });

      expect(res.status).toBe(403);
    });

    it("should deny user from accessing routes requiring specific permissions", async () => {
      // User não tem permissão lead:delete
      const res = await makeRequest("/api/v1/permissions/leads/test-id", {
        method: "DELETE",
        headers: getAuthHeaders(userSession),
      });

      expect(res.status).toBe(403);
    });

    it("should deny manager from accessing routes requiring lead:delete", async () => {
      // Manager não tem permissão lead:delete
      const res = await makeRequest("/api/v1/permissions/leads/test-id", {
        method: "DELETE",
        headers: getAuthHeaders(managerSession),
      });

      expect(res.status).toBe(403);
    });
  });

  describe("Password Reset", () => {
    it("should request password reset for existing user", async () => {
      const res = await makeRequest("/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "admin@example.com",
        }),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty("message");
    });

    it("should return success even for non-existent email (security)", async () => {
      const res = await makeRequest("/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "nonexistent@example.com",
        }),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty("message");
    });

    it("should fail to reset password with invalid token", async () => {
      const res = await makeRequest("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "admin@example.com",
          token: "invalid-token",
          password: "newpassword123",
        }),
      });

      expect(res.status).toBe(400);
    });

    it("should fail to reset password with invalid email format", async () => {
      const res = await makeRequest("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "invalid-email",
          token: "some-token",
          password: "newpassword123",
        }),
      });

      expect(res.status).toBe(400);
    });
  });

  describe("Email Verification", () => {
    it("should request email verification resend", async () => {
      const res = await makeRequest("/api/auth/resend-verification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "admin@example.com",
        }),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty("message");
    });

    it("should return success even for non-existent email (security)", async () => {
      const res = await makeRequest("/api/auth/resend-verification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "nonexistent@example.com",
        }),
      });

      expect(res.status).toBe(200);
    });

    it("should fail to verify email with invalid token", async () => {
      const res = await makeRequest("/api/auth/verify-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "admin@example.com",
          token: "invalid-token",
        }),
      });

      expect(res.status).toBe(400);
    });

    it("should fail to verify email with invalid email format", async () => {
      const res = await makeRequest("/api/auth/verify-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: "invalid-email",
          token: "some-token",
        }),
      });

      expect(res.status).toBe(400);
    });
  });
});
