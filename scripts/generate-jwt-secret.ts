#!/usr/bin/env bun

/**
 * Script para gerar uma JWT_SECRET segura
 * 
 * Uso:
 *   bun scripts/generate-jwt-secret.ts
 *   ou
 *   bun run generate:jwt-secret
 */

import { randomBytes } from 'crypto'

// Gera uma string aleatória de 64 bytes (512 bits) em base64
const generateJWTSecret = (): string => {
  const bytes = randomBytes(64)
  return bytes.toString('base64')
}

const secret = generateJWTSecret()

console.log('Generated JWT_SECRET:')
console.log(secret)
console.log('\nAdd this to your .env file:')
console.log(`JWT_SECRET=${secret}`)

