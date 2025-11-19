/**
 * Tipos TypeScript para autenticação customizada
 */

export interface JWTPayload {
  userId: string;
  sessionId: string;
  email: string;
  role?: string;
  iat?: number;
  exp?: number;
}

export interface SessionData {
  user: {
    id: string;
    email: string;
    name: string;
    emailVerified: boolean;
    image?: string | null;
    username?: string | null;
    role?: string | null;
    createdAt: Date;
    updatedAt: Date;
  };
  session: {
    id: string;
    userId: string;
    token: string;
    expiresAt: Date;
    createdAt: Date;
    updatedAt: Date;
    ipAddress?: string | null;
    userAgent?: string | null;
    activeOrganizationId?: string | null;
  };
}

export interface AuthType {
  user: SessionData['user'] | null;
  session: SessionData['session'] | null;
}

