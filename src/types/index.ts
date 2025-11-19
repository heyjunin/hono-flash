export interface CurrencyConversionResult {
  original: {
    amount: number;
    currency: string;
  };
  converted: {
    amount: number;
    currency: string;
  };
  rate: number;
  timestamp: string;
}

export interface GeoLocationResult {
  country: {
    code: string;
    name: string;
  };
  currency: {
    code: string;
    symbol: string;
  };
  state?: {
    code?: string;
    name: string;
  };
  city?: {
    name: string;
  };
}

export interface LeadResponse {
  id: string;
  success: boolean;
  message?: string;
}

// Tipos para contexto Hono customizado
export interface AppVariables {
  requestId: string;
}

// Tipos de autenticação customizada
export type { AuthType } from "../lib/auth";

// Tipo para organização no contexto
export interface OrganizationType {
  organizationId: string | null;
  organization: {
    id: string;
    name: string;
    slug: string;
  } | null;
}

// Tipo para resposta paginada
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    perPage: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

