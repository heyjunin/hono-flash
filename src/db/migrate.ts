import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";
import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { logger } from "../utils/logger";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is not set");
}

const sqlClient = neon(process.env.DATABASE_URL);
const db = drizzle(sqlClient as any);

async function runMigrations() {
  logger.info("Running migrations...");
  try {
    // Primeiro, roda as migrations do Drizzle
    await migrate(db, { migrationsFolder: "./src/db/migrations" });

    // Depois, aplica migrations SQL manuais (se existirem)
    try {
      const migrationsDir = "./src/db/migrations";
      const files = readdirSync(migrationsDir)
        .filter((f) => f.endsWith(".sql") && f.startsWith("0"))
        .sort();

      for (const file of files) {
        const sqlContent = readFileSync(join(migrationsDir, file), "utf-8");
        const statements = sqlContent
          .split(";")
          .map((s) => s.trim())
          .filter((s) => s.length > 0 && !s.startsWith("--"));

        for (const statement of statements) {
          if (statement) {
            try {
              await sqlClient(statement);
            } catch (err: any) {
              // Ignora erros de "already exists" para índices
              if (!err?.message?.includes("already exists")) {
                throw err;
              }
            }
          }
        }
        logger.info(`Applied SQL migration: ${file}`);
      }
    } catch (error: any) {
      // Se não conseguir ler o diretório, continua (não é crítico)
      if (error.code !== "ENOENT") {
        logger.warn({ error }, "Could not apply SQL migrations");
      }
    }

    logger.info("Migrations completed successfully!");
    process.exit(0);
  } catch (error) {
    logger.error({ error }, "Migrations failed");
    process.exit(1);
  }
}

runMigrations();
