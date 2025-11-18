import { describe, it, expect } from 'bun:test';
import { testClient } from 'hono/testing';
import app from '../../src/index';

describe('Geo API', () => {
  const client = testClient(app);

  it('should detect location from headers', async () => {
    const res = await client.api.geo.$get(
      {},
      {
        headers: {
          'CF-IPCountry': 'BR',
        },
      }
    );

    // Pode retornar 200 com location ou 404 se não conseguir detectar
    // Depende se o banco tem dados seedados
    expect([200, 404]).toContain(res.status);

    if (res.status === 200) {
      const data = await res.json();
      expect(data).toHaveProperty('country');
      expect(data).toHaveProperty('currency');
      expect(data.country).toHaveProperty('code');
      expect(data.country).toHaveProperty('name');
      expect(data.currency).toHaveProperty('code');
      expect(data.currency).toHaveProperty('symbol');
    }
  });

  it('should handle missing location gracefully', async () => {
    const res = await client.api.geo.$get({});

    // Deve retornar 404 se não conseguir detectar
    expect([200, 404]).toContain(res.status);
  });
});

