import { swaggerUI } from '@hono/swagger-ui';
import { Hono } from 'hono';

// Schema OpenAPI básico
const openApiSchema = {
  openapi: '3.0.0',
  info: {
    version: '1.0.0',
    title: 'Hono Microservice API',
    description: 'API para conversão de moedas, geolocalização e captura de leads',
  },
  servers: [
    {
      url: process.env.API_BASE_URL || 'http://localhost:3000',
      description: 'API Server',
    },
  ],
  paths: {
    '/api/currency/convert': {
      post: {
        summary: 'Converte valor entre moedas',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  amount: { type: 'number', minimum: 0 },
                  fromCurrency: { type: 'string', pattern: '^[A-Z]{3}$' },
                  toCurrency: { type: 'string', pattern: '^[A-Z]{3}$' },
                  productId: { type: 'string' },
                },
                required: ['amount', 'fromCurrency'],
              },
              example: {
                amount: 100,
                fromCurrency: 'BRL',
                toCurrency: 'USD',
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Conversão realizada com sucesso',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    original: {
                      type: 'object',
                      properties: {
                        amount: { type: 'number' },
                        currency: { type: 'string' },
                      },
                    },
                    converted: {
                      type: 'object',
                      properties: {
                        amount: { type: 'number' },
                        currency: { type: 'string' },
                      },
                    },
                    rate: { type: 'number' },
                    timestamp: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/geo': {
      get: {
        summary: 'Detecta geolocalização do usuário',
        responses: {
          '200': {
            description: 'Localização detectada',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    country: {
                      type: 'object',
                      properties: {
                        code: { type: 'string' },
                        name: { type: 'string' },
                      },
                    },
                    currency: {
                      type: 'object',
                      properties: {
                        code: { type: 'string' },
                        symbol: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/leads': {
      post: {
        summary: 'Cria um novo lead',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string', minLength: 2, maxLength: 200 },
                  email: { type: 'string', format: 'email' },
                  phone: { type: 'string' },
                  productId: { type: 'string' },
                  source: { type: 'string', format: 'uri' },
                  metadata: { type: 'object' },
                },
                required: ['name', 'email'],
              },
              example: {
                name: 'John Doe',
                email: 'john@example.com',
                productId: 'g1-on',
                source: 'https://example.com/promo',
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Lead criado com sucesso',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    success: { type: 'boolean' },
                    message: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
      get: {
        summary: 'Lista leads',
        parameters: [
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', default: 100 },
          },
          {
            name: 'offset',
            in: 'query',
            schema: { type: 'integer', default: 0 },
          },
        ],
        responses: {
          '200': {
            description: 'Lista de leads',
          },
        },
      },
    },
    '/api/stats': {
      get: {
        summary: 'Obtém estatísticas do sistema',
        parameters: [
          {
            name: 'hours',
            in: 'query',
            schema: { type: 'integer', default: 24, minimum: 1, maximum: 720 },
          },
        ],
        responses: {
          '200': {
            description: 'Estatísticas',
          },
        },
      },
    },
    '/health': {
      get: {
        summary: 'Health check',
        responses: {
          '200': {
            description: 'Serviço saudável',
          },
          '503': {
            description: 'Serviço degradado',
          },
        },
      },
    },
  },
};

export const docsRoutes = new Hono()
  .get(
    '/docs',
    swaggerUI({
      url: '/openapi.json',
    })
  )
  .get('/openapi.json', (c) => {
    return c.json(openApiSchema);
  });

export type DocsRoutesType = typeof docsRoutes;

