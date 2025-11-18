import { describe, it, expect, beforeAll } from 'bun:test';
import { testClient } from 'hono/testing';
import app from '../../src/index';

describe('Leads API', () => {
  const client = testClient(app);

  it('should create a lead successfully', async () => {
    // Usa email único com timestamp para evitar duplicatas
    const uniqueEmail = `john-${Date.now()}@example.com`;
    const res = await client.api.leads.$post({
      json: {
        name: 'John Doe',
        email: uniqueEmail,
        phone: '+5511999999999',
        productId: 'g1-on',
        source: 'https://example.com/promo',
      },
    });

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data).toHaveProperty('id');
    expect(data).toHaveProperty('success');
    expect(data.success).toBe(true);
    expect(data.id).toBeDefined();
  });

  it('should validate email format', async () => {
    const res = await client.api.leads.$post({
      json: {
        name: 'John Doe',
        email: 'invalid-email',
        productId: 'g1-on',
      },
    });

    expect(res.status).toBe(400);
  });

  it('should validate required fields', async () => {
    const res = await client.api.leads.$post({
      json: {
        name: 'John Doe',
        // Missing email
      },
    });

    expect(res.status).toBe(400);
  });

  it('should list leads', async () => {
    const res = await client.api.leads.$get({
      query: {
        limit: '10',
        offset: '0',
      },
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
});

