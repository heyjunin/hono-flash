#!/usr/bin/env bun

/**
 * Script para habilitar a extensão pgvector no banco de dados Postgres
 * 
 * Uso:
 *   bun scripts/enable-pgvector.ts
 *   ou
 *   bun run db:enable-pgvector
 */

import { neon } from '@neondatabase/serverless'
import { logger } from '../src/utils/logger'

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is not set')
}

const sql = neon(process.env.DATABASE_URL)

async function enablePgvector() {
  try {
    logger.info('Enabling pgvector extension...')
    
    // Executa o comando SQL para criar a extensão
    await sql`CREATE EXTENSION IF NOT EXISTS vector`
    
    logger.info('✅ pgvector extension enabled successfully!')
    
    // Verifica se a extensão foi criada
    const result = await sql`
      SELECT extname, extversion 
      FROM pg_extension 
      WHERE extname = 'vector'
    `
    
    if (result.length > 0) {
      logger.info(`Extension version: ${result[0].extversion}`)
    }
    
    process.exit(0)
  } catch (error: any) {
    // Se a extensão já existir, não é um erro crítico
    if (error?.message?.includes('already exists')) {
      logger.info('✅ pgvector extension already exists')
      process.exit(0)
    }
    
    logger.error({ error }, 'Failed to enable pgvector extension')
    console.error('\nError details:', error.message)
    console.error('\nMake sure:')
    console.error('1. Your database supports pgvector (Neon supports it)')
    console.error('2. You have the necessary permissions')
    console.error('3. The DATABASE_URL is correct')
    process.exit(1)
  }
}

enablePgvector()

