import { pgTable, text, decimal, timestamp, uuid, jsonb, varchar, integer, boolean } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Tabela de Países
export const countries = pgTable('countries', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: varchar('code', { length: 2 }).notNull().unique(), // ISO 3166-1 alpha-2 (ex: BR, US)
  code3: varchar('code3', { length: 3 }), // ISO 3166-1 alpha-3 (ex: BRA, USA)
  name: varchar('name', { length: 100 }).notNull(),
  defaultCurrencyId: uuid('default_currency_id'), // FK para currencies
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Tabela de Moedas
export const currencies = pgTable('currencies', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: varchar('code', { length: 3 }).notNull().unique(), // ISO 4217 (ex: BRL, USD, EUR)
  symbol: varchar('symbol', { length: 10 }).notNull(), // R$, $, €
  name: varchar('name', { length: 50 }).notNull(), // Real Brasileiro, US Dollar
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Tabela de Idiomas
export const languages = pgTable('languages', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: varchar('code', { length: 5 }).notNull().unique(), // ISO 639-1 (ex: pt, en, es) ou pt-BR
  name: varchar('name', { length: 50 }).notNull(), // Português, English
  nativeName: varchar('native_name', { length: 50 }), // Português, English
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Tabela de Estados/Províncias
export const states = pgTable('states', {
  id: uuid('id').defaultRandom().primaryKey(),
  countryId: uuid('country_id').notNull().references(() => countries.id),
  code: varchar('code', { length: 10 }), // Código do estado (ex: SP, CA)
  name: varchar('name', { length: 100 }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Tabela de Cidades
export const cities = pgTable('cities', {
  id: uuid('id').defaultRandom().primaryKey(),
  stateId: uuid('state_id').notNull().references(() => states.id),
  name: varchar('name', { length: 100 }).notNull(),
  latitude: decimal('latitude', { precision: 10, scale: 8 }),
  longitude: decimal('longitude', { precision: 11, scale: 8 }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Tabela de Cotações de Moeda
export const currencyRates = pgTable('currency_rates', {
  id: uuid('id').defaultRandom().primaryKey(),
  baseCurrencyId: uuid('base_currency_id').notNull().references(() => currencies.id),
  targetCurrencyId: uuid('target_currency_id').notNull().references(() => currencies.id),
  rate: decimal('rate', { precision: 20, scale: 8 }).notNull(),
  source: varchar('source', { length: 50 }), // awesomeapi, exchangerate-api, etc
  fetchedAt: timestamp('fetched_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Tabela de Leads
export const leads = pgTable('leads', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 200 }).notNull(),
  email: varchar('email', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 50 }),
  productId: varchar('product_id', { length: 100 }), // ID do produto (ex: g1-on, blackbox)
  source: varchar('source', { length: 200 }), // URL ou identificador da página/campanha
  organizationId: text('organization_id'), // FK para organization (do auth-schema)
  countryId: uuid('country_id').references(() => countries.id),
  stateId: uuid('state_id').references(() => states.id),
  cityId: uuid('city_id').references(() => cities.id),
  currencyId: uuid('currency_id').references(() => currencies.id),
  originalPrice: decimal('original_price', { precision: 10, scale: 2 }),
  originalCurrencyId: uuid('original_currency_id').references(() => currencies.id),
  convertedPrice: decimal('converted_price', { precision: 10, scale: 2 }),
  convertedCurrencyId: uuid('converted_currency_id').references(() => currencies.id),
  metadata: jsonb('metadata'), // Dados extras do formulário
  userLocation: jsonb('user_location'), // Dados de geolocalização completos
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Tabela de Requisições de Geolocalização (opcional, para analytics)
export const geoRequests = pgTable('geo_requests', {
  id: uuid('id').defaultRandom().primaryKey(),
  ipAddress: varchar('ip_address', { length: 45 }), // IPv4 ou IPv6
  ipAddressHash: varchar('ip_address_hash', { length: 64 }), // Hash SHA-256 para privacidade
  countryId: uuid('country_id').references(() => countries.id),
  stateId: uuid('state_id').references(() => states.id),
  cityId: uuid('city_id').references(() => cities.id),
  currencyDetected: varchar('currency_detected', { length: 3 }),
  userAgent: text('user_agent'),
  requestedAt: timestamp('requested_at').defaultNow().notNull(),
});

// Relações
export const countriesRelations = relations(countries, ({ one, many }) => ({
  defaultCurrency: one(currencies, {
    fields: [countries.defaultCurrencyId],
    references: [currencies.id],
  }),
  states: many(states),
  leads: many(leads),
  geoRequests: many(geoRequests),
}));

export const currenciesRelations = relations(currencies, ({ many }) => ({
  countries: many(countries),
  baseRates: many(currencyRates, { relationName: 'baseCurrency' }),
  targetRates: many(currencyRates, { relationName: 'targetCurrency' }),
  leadsOriginal: many(leads, { relationName: 'originalCurrency' }),
  leadsConverted: many(leads, { relationName: 'convertedCurrency' }),
}));

export const statesRelations = relations(states, ({ one, many }) => ({
  country: one(countries, {
    fields: [states.countryId],
    references: [countries.id],
  }),
  cities: many(cities),
  leads: many(leads),
  geoRequests: many(geoRequests),
}));

export const citiesRelations = relations(cities, ({ one, many }) => ({
  state: one(states, {
    fields: [cities.stateId],
    references: [states.id],
  }),
  leads: many(leads),
  geoRequests: many(geoRequests),
}));

export const currencyRatesRelations = relations(currencyRates, ({ one }) => ({
  baseCurrency: one(currencies, {
    fields: [currencyRates.baseCurrencyId],
    references: [currencies.id],
    relationName: 'baseCurrency',
  }),
  targetCurrency: one(currencies, {
    fields: [currencyRates.targetCurrencyId],
    references: [currencies.id],
    relationName: 'targetCurrency',
  }),
}));

export const leadsRelations = relations(leads, ({ one }) => ({
  country: one(countries, {
    fields: [leads.countryId],
    references: [countries.id],
  }),
  state: one(states, {
    fields: [leads.stateId],
    references: [states.id],
  }),
  city: one(cities, {
    fields: [leads.cityId],
    references: [cities.id],
  }),
  currency: one(currencies, {
    fields: [leads.currencyId],
    references: [currencies.id],
  }),
  originalCurrency: one(currencies, {
    fields: [leads.originalCurrencyId],
    references: [currencies.id],
    relationName: 'originalCurrency',
  }),
  convertedCurrency: one(currencies, {
    fields: [leads.convertedCurrencyId],
    references: [currencies.id],
    relationName: 'convertedCurrency',
  }),
}));

export const geoRequestsRelations = relations(geoRequests, ({ one }) => ({
  country: one(countries, {
    fields: [geoRequests.countryId],
    references: [countries.id],
  }),
  state: one(states, {
    fields: [geoRequests.stateId],
    references: [states.id],
  }),
  city: one(cities, {
    fields: [geoRequests.cityId],
    references: [cities.id],
  }),
}));

