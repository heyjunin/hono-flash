import { describe, it, expect, beforeAll } from 'bun:test';
import app from '../../src/index';
import { signInUser, getOrganizationId, getAuthHeadersWithOrg } from '../helpers/auth';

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
  const url = new URL(path, 'http://localhost');
  const request = new Request(url.toString(), {
    method: options.method || 'GET',
    headers: options.headers,
    body: options.body,
  });

  return app.fetch(request);
}

describe('Leads API', () => {
  let adminToken: string;
  let adminOrgId: string | null;

  beforeAll(async () => {
    // Autentica admin e obtém organização para os testes
    adminToken = await signInUser('admin@example.com', 'admin123');
    adminOrgId = await getOrganizationId(adminToken);
  });

  it('should create a lead successfully (public)', async () => {
    // Usa email único com timestamp para evitar duplicatas
    const uniqueEmail = `john-${Date.now()}@example.com`;
    const res = await makeRequest('/api/leads', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'John Doe',
        email: uniqueEmail,
        phone: '+5511999999999',
        productId: 'g1-on',
        source: 'https://example.com/promo',
      }),
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data).toHaveProperty('id');
    expect(data).toHaveProperty('success');
    expect(data.success).toBe(true);
    expect(data.id).toBeDefined();
  });

  it('should validate email format', async () => {
    const res = await makeRequest('/api/leads', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'John Doe',
        email: 'invalid-email',
        productId: 'g1-on',
      }),
    });

    expect(res.status).toBe(400);
  });

  it('should validate required fields', async () => {
    const res = await makeRequest('/api/leads', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'John Doe',
        // Missing email
      }),
    });

    expect(res.status).toBe(400);
  });

  it('should list leads when authenticated with organization', async () => {
    if (!adminOrgId) {
      // Se não há organização, pula o teste
      return;
    }

    const res = await makeRequest('/api/leads?limit=10&offset=0', {
      method: 'GET',
      headers: getAuthHeadersWithOrg(adminToken, adminOrgId),
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty('leads');
    expect(data).toHaveProperty('pagination');
    expect(Array.isArray(data.leads)).toBe(true);
    expect(data.pagination).toHaveProperty('total');
    expect(data.pagination).toHaveProperty('page');
    expect(data.pagination).toHaveProperty('perPage');
    expect(data.pagination).toHaveProperty('totalPages');
  });

  it('should require organization for listing leads', async () => {
    const res = await makeRequest('/api/leads?limit=10&offset=0', {
      method: 'GET',
    });

    // Deve retornar 400 se não tiver organização
    expect(res.status).toBe(400);
  });

  it('should create lead with organization when authenticated', async () => {
    if (!adminOrgId) {
      return;
    }

    const uniqueEmail = `org-lead-${Date.now()}@example.com`;
    const res = await makeRequest('/api/leads', {
      method: 'POST',
      headers: {
        ...getAuthHeadersWithOrg(adminToken, adminOrgId),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Org Lead',
        email: uniqueEmail,
        phone: '+5511999999999',
        productId: 'g1-on',
        source: 'https://example.com/promo',
      }),
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data).toHaveProperty('id');
    expect(data).toHaveProperty('success');
    expect(data.success).toBe(true);
  });
});

