import { describe, it, expect } from 'bun:test';
import { testClient } from 'hono/testing';
import app from '../../src/index';

describe('Currency API', () => {
  const client = testClient(app);

  it('should convert currency from BRL to USD', async () => {
    const res = await client.api.currency.convert.$post({
      json: {
        amount: 100,
        fromCurrency: 'BRL',
        toCurrency: 'USD',
      },
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty('original');
    expect(data).toHaveProperty('converted');
    expect(data).toHaveProperty('rate');
    expect(data).toHaveProperty('timestamp');
    expect(data.original.amount).toBe(100);
    expect(data.original.currency).toBe('BRL');
    expect(data.converted.currency).toBe('USD');
    expect(typeof data.rate).toBe('number');
    expect(data.rate).toBeGreaterThan(0);
  });

  it('should auto-detect target currency when not provided', async () => {
    const res = await client.api.currency.convert.$post({
      json: {
        amount: 44,
        fromCurrency: 'BRL',
      },
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toHaveProperty('converted');
    expect(data.converted.currency).toBeDefined();
  });

  it('should return same amount when currencies are equal', async () => {
    const res = await client.api.currency.convert.$post({
      json: {
        amount: 100,
        fromCurrency: 'USD',
        toCurrency: 'USD',
      },
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.rate).toBe(1);
    expect(data.original.amount).toBe(data.converted.amount);
  });

  it('should validate input schema', async () => {
    const res = await client.api.currency.convert.$post({
      json: {
        amount: -10, // Invalid: negative amount
        fromCurrency: 'BRL',
      },
    });

    expect(res.status).toBe(400);
  });
});

