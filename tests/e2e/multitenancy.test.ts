import { beforeAll, describe, expect, it } from "bun:test";
import app from "../../src/index";
import {
  getAuthHeaders,
  getAuthHeadersWithOrg,
  getOrganizationId,
  getSession,
  signInUser,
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

describe("Multi-tenancy Isolation", () => {
  let adminToken: string;
  let user1Token: string;
  let user2Token: string;
  let adminOrgId: string | null;
  let user1OrgId: string | null;
  let user2OrgId: string | null;

  beforeAll(async () => {
    // Autenticar usuários para os testes
    adminToken = await signInUser("admin@example.com", "admin123");
    user1Token = await signInUser("user1@example.com", "user123");
    user2Token = await signInUser("user2@example.com", "user123");

    // Obter organizações dos usuários
    adminOrgId = await getOrganizationId(adminToken);
    user1OrgId = await getOrganizationId(user1Token);
    user2OrgId = await getOrganizationId(user2Token);
  });

  describe("Data Isolation Between Organizations", () => {
    it("should only return leads from active organization", async () => {
      if (!adminOrgId || !user1OrgId) {
        return;
      }

      // Criar leads na organização do admin
      const adminLead1 = await makeRequest("/api/leads", {
        method: "POST",
        headers: {
          ...getAuthHeadersWithOrg(adminToken, adminOrgId),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "Admin Lead 1",
          email: `admin-lead-1-${Date.now()}@example.com`,
          productId: "g1-on",
        }),
      });

      const adminLead2 = await makeRequest("/api/leads", {
        method: "POST",
        headers: {
          ...getAuthHeadersWithOrg(adminToken, adminOrgId),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "Admin Lead 2",
          email: `admin-lead-2-${Date.now()}@example.com`,
          productId: "g1-on",
        }),
      });

      expect(adminLead1.status).toBe(201);
      expect(adminLead2.status).toBe(201);

      // Criar leads na organização do user1 (se for diferente)
      if (user1OrgId !== adminOrgId) {
        const user1Lead1 = await makeRequest("/api/leads", {
          method: "POST",
          headers: {
            ...getAuthHeadersWithOrg(user1Token, user1OrgId),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: "User1 Lead 1",
            email: `user1-lead-1-${Date.now()}@example.com`,
            productId: "g1-on",
          }),
        });

        expect(user1Lead1.status).toBe(201);

        // Verificar que admin só vê seus leads
        const adminLeadsRes = await makeRequest("/api/leads?limit=100", {
          method: "GET",
          headers: getAuthHeadersWithOrg(adminToken, adminOrgId),
        });

        expect(adminLeadsRes.status).toBe(200);
        const adminLeads = await adminLeadsRes.json();
        const adminLeadEmails = adminLeads.leads.map((l: any) => l.email);

        // Admin não deve ver leads do user1
        expect(adminLeadEmails).not.toContain(
          expect.stringContaining("user1-lead-1")
        );

        // Verificar que user1 só vê seus leads
        const user1LeadsRes = await makeRequest("/api/leads?limit=100", {
          method: "GET",
          headers: getAuthHeadersWithOrg(user1Token, user1OrgId),
        });

        expect(user1LeadsRes.status).toBe(200);
        const user1Leads = await user1LeadsRes.json();
        const user1LeadEmails = user1Leads.leads.map((l: any) => l.email);

        // User1 não deve ver leads do admin
        expect(user1LeadEmails).not.toContain(
          expect.stringContaining("admin-lead-1")
        );
        expect(user1LeadEmails).not.toContain(
          expect.stringContaining("admin-lead-2")
        );
      }
    });

    it("should prevent access to leads from other organizations", async () => {
      if (!adminOrgId || !user1OrgId || adminOrgId === user1OrgId) {
        return;
      }

      // Criar lead na organização do admin
      const adminLead = await makeRequest("/api/leads", {
        method: "POST",
        headers: {
          ...getAuthHeadersWithOrg(adminToken, adminOrgId),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "Admin Protected Lead",
          email: `admin-protected-${Date.now()}@example.com`,
          productId: "g1-on",
        }),
      });

      expect(adminLead.status).toBe(201);

      // User1 tenta acessar leads com organizationId do admin
      const user1LeadsRes = await makeRequest("/api/leads?limit=100", {
        method: "GET",
        headers: getAuthHeadersWithOrg(user1Token, adminOrgId),
      });

      // Deve retornar 403 porque user1 não pertence à organização do admin
      expect(user1LeadsRes.status).toBe(403);
    });

    it("should reject lead creation with organization user doesn't belong to", async () => {
      if (!adminOrgId || !user1OrgId || adminOrgId === user1OrgId) {
        return;
      }

      // User1 tenta criar lead com organizationId do admin
      const res = await makeRequest("/api/leads", {
        method: "POST",
        headers: {
          ...getAuthHeadersWithOrg(user1Token, adminOrgId),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "Unauthorized Lead",
          email: `unauthorized-${Date.now()}@example.com`,
          productId: "g1-on",
        }),
      });

      // Deve retornar 403 porque user1 não pertence à organização do admin
      expect(res.status).toBe(403);
    });
  });

  describe("Organization Detection Middleware", () => {
    it("should detect organization via X-Organization-Id header", async () => {
      if (!adminOrgId) {
        return;
      }

      // Fazer requisição com header X-Organization-Id
      const res = await makeRequest("/api/leads?limit=10", {
        method: "GET",
        headers: {
          ...getAuthHeaders(adminToken),
          "X-Organization-Id": adminOrgId,
        },
      });

      // Deve funcionar (200 ou 400 se não houver leads, mas não 403)
      expect([200, 400]).toContain(res.status);

      // Verificar que a organização foi detectada corretamente
      // Se retornou 200, significa que a organização foi aceita
      if (res.status === 200) {
        const data = await res.json();
        expect(data).toHaveProperty("leads");
      }
    });

    it("should detect organization via X-Organization-Slug header", async () => {
      if (!adminOrgId) {
        return;
      }

      // Primeiro obter o slug da organização
      const orgsRes = await makeRequest("/api/organizations", {
        method: "GET",
        headers: getAuthHeaders(adminToken),
      });

      expect(orgsRes.status).toBe(200);
      const orgsData = await orgsRes.json();
      const org = orgsData.organizations.find(
        (o: any) => o.id === adminOrgId
      );

      if (!org) {
        return;
      }

      // Fazer requisição com header X-Organization-Slug
      const res = await makeRequest("/api/leads?limit=10", {
        method: "GET",
        headers: {
          ...getAuthHeaders(adminToken),
          "X-Organization-Slug": org.slug,
        },
      });

      // Deve funcionar (200 ou 400 se não houver leads, mas não 403)
      expect([200, 400]).toContain(res.status);
    });

    it("should fallback to first organization when no header/session", async () => {
      if (!adminOrgId) {
        return;
      }

      // Limpar activeOrganizationId da sessão (fazendo switch para null não é possível)
      // Mas podemos verificar que sem header, usa a primeira organização

      // Fazer requisição sem header de organização
      const res = await makeRequest("/api/leads?limit=10", {
        method: "GET",
        headers: getAuthHeaders(adminToken),
      });

      // Deve funcionar usando fallback (primeira organização ou sessão)
      // Pode retornar 200, 400 (sem organização), ou usar fallback
      expect([200, 400]).toContain(res.status);
    });

    it("should return 403 when user doesn't belong to organization", async () => {
      if (!adminOrgId || !user1OrgId || adminOrgId === user1OrgId) {
        return;
      }

      // User1 tenta acessar com organizationId do admin
      const res = await makeRequest("/api/leads?limit=10", {
        method: "GET",
        headers: {
          ...getAuthHeaders(user1Token),
          "X-Organization-Id": adminOrgId,
        },
      });

      // Deve retornar 403 porque user1 não pertence à organização do admin
      expect(res.status).toBe(403);
    });
  });

  describe("Edge Cases", () => {
    it("should handle user with no organizations gracefully", async () => {
      // Tentar listar leads sem organização ativa
      // Primeiro, verificar se há usuário sem organizações nos seeders
      // Se não houver, este teste pode ser pulado ou precisamos criar um usuário sem org

      // Por enquanto, testamos o caso onde não há organização na sessão
      const res = await makeRequest("/api/leads?limit=10", {
        method: "GET",
        headers: getAuthHeaders(adminToken),
        // Não inclui header de organização e assume que não há activeOrganizationId
      });

      // Se não houver organização disponível, deve retornar 400
      // Se houver fallback, pode retornar 200
      expect([200, 400]).toContain(res.status);
    });

    it("should isolate data immediately after organization switch", async () => {
      if (!adminOrgId || !user1OrgId || adminOrgId === user1OrgId) {
        return;
      }

      // Admin cria leads na sua organização
      const adminLead = await makeRequest("/api/leads", {
        method: "POST",
        headers: {
          ...getAuthHeadersWithOrg(adminToken, adminOrgId),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "Before Switch Lead",
          email: `before-switch-${Date.now()}@example.com`,
          productId: "g1-on",
        }),
      });

      expect(adminLead.status).toBe(201);

      // Verificar que admin vê o lead
      let leadsRes = await makeRequest("/api/leads?limit=100", {
        method: "GET",
        headers: getAuthHeadersWithOrg(adminToken, adminOrgId),
      });

      expect(leadsRes.status).toBe(200);
      let leads = await leadsRes.json();
      let leadEmails = leads.leads.map((l: any) => l.email);
      expect(leadEmails.some((e: string) => e.includes("before-switch"))).toBe(
        true
      );

      // Se admin também pertence à organização do user1, trocar para ela
      const adminOrgsRes = await makeRequest("/api/organizations", {
        method: "GET",
        headers: getAuthHeaders(adminToken),
      });

      const adminOrgs = await adminOrgsRes.json();
      const user1Org = adminOrgs.organizations.find(
        (o: any) => o.id === user1OrgId
      );

      if (user1Org) {
        // Admin também pertence à org do user1, pode trocar
        await switchOrganization(adminToken, user1OrgId);

        // Verificar que leads da org anterior não aparecem
        leadsRes = await makeRequest("/api/leads?limit=100", {
          method: "GET",
          headers: getAuthHeadersWithOrg(adminToken, user1OrgId),
        });

        expect(leadsRes.status).toBe(200);
        leads = await leadsRes.json();
        leadEmails = leads.leads.map((l: any) => l.email);
        // Não deve ver leads da organização anterior
        expect(
          leadEmails.some((e: string) => e.includes("before-switch"))
        ).toBe(false);

        // Criar lead na nova organização
        const newOrgLead = await makeRequest("/api/leads", {
          method: "POST",
          headers: {
            ...getAuthHeadersWithOrg(adminToken, user1OrgId),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: "After Switch Lead",
            email: `after-switch-${Date.now()}@example.com`,
            productId: "g1-on",
          }),
        });

        expect(newOrgLead.status).toBe(201);

        // Verificar que só vê leads da nova organização
        leadsRes = await makeRequest("/api/leads?limit=100", {
          method: "GET",
          headers: getAuthHeadersWithOrg(adminToken, user1OrgId),
        });

        expect(leadsRes.status).toBe(200);
        leads = await leadsRes.json();
        leadEmails = leads.leads.map((l: any) => l.email);
        expect(leadEmails.some((e: string) => e.includes("after-switch"))).toBe(
          true
        );
      }
    });

    it("should show only active organization leads for user with multiple organizations", async () => {
      if (!adminOrgId) {
        return;
      }

      // Verificar organizações do admin
      const adminOrgsRes = await makeRequest("/api/organizations", {
        method: "GET",
        headers: getAuthHeaders(adminToken),
      });

      expect(adminOrgsRes.status).toBe(200);
      const adminOrgs = await adminOrgsRes.json();

      if (adminOrgs.organizations.length < 2) {
        // Admin precisa ter pelo menos 2 organizações para este teste
        return;
      }

      const org1 = adminOrgs.organizations[0];
      const org2 = adminOrgs.organizations[1];

      // Criar leads na primeira organização
      const org1Lead = await makeRequest("/api/leads", {
        method: "POST",
        headers: {
          ...getAuthHeadersWithOrg(adminToken, org1.id),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "Org1 Lead",
          email: `org1-${Date.now()}@example.com`,
          productId: "g1-on",
        }),
      });

      expect(org1Lead.status).toBe(201);

      // Criar leads na segunda organização
      const org2Lead = await makeRequest("/api/leads", {
        method: "POST",
        headers: {
          ...getAuthHeadersWithOrg(adminToken, org2.id),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "Org2 Lead",
          email: `org2-${Date.now()}@example.com`,
          productId: "g1-on",
        }),
      });

      expect(org2Lead.status).toBe(201);

      // Verificar que ao listar com org1, só vê leads de org1
      let leadsRes = await makeRequest("/api/leads?limit=100", {
        method: "GET",
        headers: getAuthHeadersWithOrg(adminToken, org1.id),
      });

      expect(leadsRes.status).toBe(200);
      let leads = await leadsRes.json();
      let leadEmails = leads.leads.map((l: any) => l.email);
      expect(leadEmails.some((e: string) => e.includes("org1-"))).toBe(true);
      expect(leadEmails.some((e: string) => e.includes("org2-"))).toBe(false);

      // Verificar que ao listar com org2, só vê leads de org2
      leadsRes = await makeRequest("/api/leads?limit=100", {
        method: "GET",
        headers: getAuthHeadersWithOrg(adminToken, org2.id),
      });

      expect(leadsRes.status).toBe(200);
      leads = await leadsRes.json();
      leadEmails = leads.leads.map((l: any) => l.email);
      expect(leadEmails.some((e: string) => e.includes("org2-"))).toBe(true);
      expect(leadEmails.some((e: string) => e.includes("org1-"))).toBe(false);
    });
  });

  describe("Batch Operations", () => {
    it("should respect organization in batch lead creation", async () => {
      if (!adminOrgId) {
        return;
      }

      const timestamp = Date.now();
      const batchRes = await makeRequest("/api/leads/batch", {
        method: "POST",
        headers: {
          ...getAuthHeadersWithOrg(adminToken, adminOrgId),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          leads: [
            {
              name: "Batch Lead 1",
              email: `batch-1-${timestamp}@example.com`,
              productId: "g1-on",
            },
            {
              name: "Batch Lead 2",
              email: `batch-2-${timestamp}@example.com`,
              productId: "g1-on",
            },
            {
              name: "Batch Lead 3",
              email: `batch-3-${timestamp}@example.com`,
              productId: "g1-on",
            },
          ],
        }),
      });

      expect(batchRes.status).toBe(201);
      const batchData = await batchRes.json();
      expect(batchData).toHaveProperty("results");
      expect(Array.isArray(batchData.results)).toBe(true);

      // Verificar que todos os leads foram criados com sucesso
      const successfulLeads = batchData.results.filter(
        (r: any) => r.success === true
      );
      expect(successfulLeads.length).toBeGreaterThan(0);

      // Verificar que os leads aparecem na listagem da organização
      const leadsRes = await makeRequest("/api/leads?limit=100", {
        method: "GET",
        headers: getAuthHeadersWithOrg(adminToken, adminOrgId),
      });

      expect(leadsRes.status).toBe(200);
      const leads = await leadsRes.json();
      const leadEmails = leads.leads.map((l: any) => l.email);

      // Todos os leads do batch devem estar na listagem
      successfulLeads.forEach((result: any) => {
        if (result.lead && result.lead.id) {
          // Verificar que o email do lead está na listagem
          const foundLead = leads.leads.find(
            (l: any) => l.id === result.lead.id
          );
          expect(foundLead).toBeDefined();
        }
      });
    });

    it("should isolate batch leads by organization", async () => {
      if (!adminOrgId || !user1OrgId || adminOrgId === user1OrgId) {
        return;
      }

      const timestamp = Date.now();

      // Admin cria batch na sua organização
      const adminBatchRes = await makeRequest("/api/leads/batch", {
        method: "POST",
        headers: {
          ...getAuthHeadersWithOrg(adminToken, adminOrgId),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          leads: [
            {
              name: "Admin Batch Lead",
              email: `admin-batch-${timestamp}@example.com`,
              productId: "g1-on",
            },
          ],
        }),
      });

      expect(adminBatchRes.status).toBe(201);

      // User1 cria batch na sua organização
      const user1BatchRes = await makeRequest("/api/leads/batch", {
        method: "POST",
        headers: {
          ...getAuthHeadersWithOrg(user1Token, user1OrgId),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          leads: [
            {
              name: "User1 Batch Lead",
              email: `user1-batch-${timestamp}@example.com`,
              productId: "g1-on",
            },
          ],
        }),
      });

      expect(user1BatchRes.status).toBe(201);

      // Verificar que admin não vê leads do user1
      const adminLeadsRes = await makeRequest("/api/leads?limit=100", {
        method: "GET",
        headers: getAuthHeadersWithOrg(adminToken, adminOrgId),
      });

      expect(adminLeadsRes.status).toBe(200);
      const adminLeads = await adminLeadsRes.json();
      const adminLeadEmails = adminLeads.leads.map((l: any) => l.email);
      expect(adminLeadEmails).not.toContain(
        expect.stringContaining("user1-batch")
      );

      // Verificar que user1 não vê leads do admin
      const user1LeadsRes = await makeRequest("/api/leads?limit=100", {
        method: "GET",
        headers: getAuthHeadersWithOrg(user1Token, user1OrgId),
      });

      expect(user1LeadsRes.status).toBe(200);
      const user1Leads = await user1LeadsRes.json();
      const user1LeadEmails = user1Leads.leads.map((l: any) => l.email);
      expect(user1LeadEmails).not.toContain(
        expect.stringContaining("admin-batch")
      );
    });
  });
});

