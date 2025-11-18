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

