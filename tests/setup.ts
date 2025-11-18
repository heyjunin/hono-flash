// Setup para testes
import { beforeAll, afterAll } from 'bun:test';

beforeAll(() => {
  // Configurações antes de todos os testes
  process.env.NODE_ENV = 'test';
});

afterAll(() => {
  // Cleanup após todos os testes
});

