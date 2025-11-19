// Setup para testes
// IMPORTANTE: Variáveis de ambiente devem ser definidas ANTES de qualquer import
// que dependa delas (como src/index.ts que importa src/config/env)

// Configura variáveis de ambiente para testes
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://test:test@localhost:5432/test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key-minimum-32-characters-long-for-testing';
process.env.ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS || '*';
process.env.LOG_LEVEL = process.env.LOG_LEVEL || 'error'; // Reduz logs durante testes
process.env.EMAIL_ENABLED = process.env.EMAIL_ENABLED || 'false';
process.env.EMAIL_VERIFICATION_ENABLED = process.env.EMAIL_VERIFICATION_ENABLED || 'false';
process.env.EMAIL_PROVIDER = process.env.EMAIL_PROVIDER || 'console';
process.env.FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

import { beforeAll, afterAll } from 'bun:test';

beforeAll(() => {
  // Configurações adicionais antes de todos os testes (se necessário)
});

afterAll(() => {
  // Cleanup após todos os testes
});

