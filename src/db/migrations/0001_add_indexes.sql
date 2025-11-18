-- Adiciona índices para melhorar performance

-- Índice para leads.created_at (consultas ordenadas por data)
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at DESC);

-- Índice para currency_rates.expires_at (buscar rates não expiradas)
CREATE INDEX IF NOT EXISTS idx_currency_rates_expires_at ON currency_rates(expires_at);

-- Índice composto para currency_rates (buscar rate específica)
CREATE INDEX IF NOT EXISTS idx_currency_rates_pair ON currency_rates(base_currency_id, target_currency_id);

-- Índice para currency_rates.fetched_at (ordenar por mais recente)
CREATE INDEX IF NOT EXISTS idx_currency_rates_fetched_at ON currency_rates(fetched_at DESC);

-- Índice para leads.email (buscar leads por email)
CREATE INDEX IF NOT EXISTS idx_leads_email ON leads(email);

-- Índice para leads.product_id (filtrar por produto)
CREATE INDEX IF NOT EXISTS idx_leads_product_id ON leads(product_id) WHERE product_id IS NOT NULL;

