import { SignJWT, jwtVerify } from 'jose';
import { env } from '../../config/env';
import type { JWTPayload } from './types';

const secret = new TextEncoder().encode(
  env.JWT_SECRET || 'change-me-in-production'
);

/**
 * Cria um access token JWT
 * Expira em 15 minutos
 */
export async function createAccessToken(
  payload: Omit<JWTPayload, 'iat' | 'exp'>
): Promise<string> {
  const jwt = await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(secret);

  return jwt;
}

/**
 * Cria um refresh token JWT
 * Expira em 7 dias
 */
export async function createRefreshToken(sessionId: string): Promise<string> {
  const jwt = await new SignJWT({ sessionId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secret);

  return jwt;
}

/**
 * Verifica e decodifica um token JWT
 * Retorna null se o token for inválido ou expirado
 */
export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload as JWTPayload;
  } catch {
    return null;
  }
}

/**
 * Verifica um refresh token
 * Retorna apenas o sessionId se válido
 */
export async function verifyRefreshToken(
  token: string
): Promise<{ sessionId: string } | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    if (payload.sessionId && typeof payload.sessionId === 'string') {
      return { sessionId: payload.sessionId };
    }
    return null;
  } catch {
    return null;
  }
}

