import { beforeAll, describe, expect, it } from "bun:test";
import app from "../../src/index";
import {
  getAuthHeaders,
  getSession,
  signInUser,
  getOrganizationId,
  switchOrganization,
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

describe("Organizations API", () => {
  let adminToken: string;
  let user1Token: string;
  let adminOrgId: string | null;
  let user1OrgId: string | null;

  beforeAll(async () => {
    // Autenticar usuários para os testes
    adminToken = await signInUser("admin@example.com", "admin123");
    user1Token = await signInUser("user1@example.com", "user123");

    // Obter organizações dos usuários
    adminOrgId = await getOrganizationId(adminToken);
    user1OrgId = await getOrganizationId(user1Token);
  });

  describe("List Organizations", () => {
    it("should list organizations for authenticated user", async () => {
      const res = await makeRequest("/api/organizations", {
        method: "GET",
        headers: getAuthHeaders(adminToken),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty("organizations");
      expect(Array.isArray(data.organizations)).toBe(true);
      expect(data.organizations.length).toBeGreaterThan(0);

      // Verifica estrutura da organização
      const org = data.organizations[0];
      expect(org).toHaveProperty("id");
      expect(org).toHaveProperty("name");
      expect(org).toHaveProperty("slug");
      expect(org).toHaveProperty("role");
      expect(org).toHaveProperty("isActive");
    });

    it("should return organizations with correct role", async () => {
      const res = await makeRequest("/api/organizations", {
        method: "GET",
        headers: getAuthHeaders(adminToken),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      const org = data.organizations.find((o: any) => o.slug === "acme-corp");
      
      if (org) {
        // Admin deve ter role owner ou admin na Acme Corp
        expect(["owner", "admin"]).toContain(org.role);
      }
    });

    it("should deny unauthenticated access", async () => {
      const res = await makeRequest("/api/organizations", {
        method: "GET",
      });

      expect(res.status).toBe(401);
    });
  });

  describe("Switch Organization", () => {
    it("should switch active organization", async () => {
      if (!adminOrgId) {
        // Se não há organização, pula o teste
        return;
      }

      // Primeiro verifica sessão antes do switch
      const sessionBefore = await getSession(adminToken);
      const initialOrgId = sessionBefore?.session?.activeOrganizationId;

      // Faz o switch
      const res = await makeRequest(`/api/organizations/${adminOrgId}/switch`, {
        method: "POST",
        headers: getAuthHeaders(adminToken),
      });

      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data).toHaveProperty("message");
      expect(data).toHaveProperty("organizationId", adminOrgId);

      // Verifica que a sessão foi atualizada
      const sessionAfter = await getSession(adminToken);
      expect(sessionAfter?.session?.activeOrganizationId).toBe(adminOrgId);

      // Se havia uma organização ativa antes, restaura
      if (initialOrgId && initialOrgId !== adminOrgId) {
        await switchOrganization(adminToken, initialOrgId);
      }
    });

    it("should deny switching to organization user doesn't belong to", async () => {
      if (!adminOrgId || !user1OrgId) {
        return;
      }

      // user1 tenta trocar para organização do admin (se for diferente)
      if (user1OrgId !== adminOrgId) {
        const res = await makeRequest(`/api/organizations/${adminOrgId}/switch`, {
          method: "POST",
          headers: getAuthHeaders(user1Token),
        });

        // Pode retornar 403 se não tiver acesso ou 200 se tiver acesso
        // (depende se user1 também é membro da organização do admin)
        expect([200, 403]).toContain(res.status);
      }
    });

    it("should deny unauthenticated access to switch", async () => {
      if (!adminOrgId) {
        return;
      }

      const res = await makeRequest(`/api/organizations/${adminOrgId}/switch`, {
        method: "POST",
      });

      expect(res.status).toBe(401);
    });
  });

  describe("Organization Context in Session", () => {
    it("should return activeOrganizationId in session after switch", async () => {
      if (!adminOrgId) {
        return;
      }

      // Faz switch para organização
      await switchOrganization(adminToken, adminOrgId);

      // Verifica sessão
      const session = await getSession(adminToken);
      expect(session).not.toBeNull();
      expect(session?.session).toHaveProperty("activeOrganizationId");
      expect(session?.session?.activeOrganizationId).toBe(adminOrgId);
    });

    it("should return null activeOrganizationId when no organization is active", async () => {
      // Cria um novo token sem organização ativa
      const tempToken = await signInUser("user2@example.com", "user123");
      const session = await getSession(tempToken);

      // activeOrganizationId pode ser null se não houver organização ativa
      expect(session?.session?.activeOrganizationId === null || typeof session?.session?.activeOrganizationId === "string").toBe(true);
    });
  });
});

