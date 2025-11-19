-- Adiciona coluna organization_id à tabela leads
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "organization_id" text;

-- Adiciona foreign key para organization (do auth-schema)
-- Nota: A tabela organization está no auth-schema, então a referência é direta
ALTER TABLE "leads" ADD CONSTRAINT IF NOT EXISTS "leads_organization_id_organization_id_fk" 
  FOREIGN KEY ("organization_id") REFERENCES "organization"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- Adiciona índice para performance em queries filtradas por organização
CREATE INDEX IF NOT EXISTS "leads_organization_id_idx" ON "leads"("organization_id");

