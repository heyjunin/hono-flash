import type { Context } from 'hono';

// Constantes de configuração
const COOKIE_CONFIG = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'Strict' as const,
  path: '/',
  // Usa __Host- prefix em produção para proteção extra
  // Requer Secure=true e Path=/
  useHostPrefix: process.env.NODE_ENV === 'production',
};

const ACCESS_TOKEN_MAX_AGE = 15 * 60; // 15 minutos
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60; // 7 dias

/**
 * Gera nome do cookie com prefixo de segurança se necessário
 */
function getCookieName(name: string): string {
  if (COOKIE_CONFIG.useHostPrefix) {
    return `__Host-${name}`;
  }
  return name;
}

/**
 * Parse cookies de forma robusta
 */
function parseCookies(cookieHeader: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  
  if (!cookieHeader) {
    return cookies;
  }

  cookieHeader.split(';').forEach((cookie) => {
    const trimmed = cookie.trim();
    if (!trimmed) return;
    
    const [key, ...values] = trimmed.split('=');
    if (key && values.length > 0) {
      const value = values.join('=').trim();
      if (value) {
        try {
          cookies[key.trim()] = decodeURIComponent(value);
        } catch {
          // Se falhar decode, usa valor original
          cookies[key.trim()] = value;
        }
      }
    }
  });

  return cookies;
}

/**
 * Formata cookie com todas as opções de segurança
 */
function formatCookie(name: string, value: string, maxAge: number): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`, // URL encode para segurança
    `HttpOnly`,
    `Secure=${COOKIE_CONFIG.secure}`,
    `SameSite=${COOKIE_CONFIG.sameSite}`,
    `Path=${COOKIE_CONFIG.path}`,
    `Max-Age=${maxAge}`,
  ];

  // Adiciona Expires para compatibilidade com navegadores antigos
  const expires = new Date(Date.now() + maxAge * 1000).toUTCString();
  parts.push(`Expires=${expires}`);

  return parts.join('; ');
}

/**
 * Valida formato do token antes de processar
 */
function isValidTokenFormat(token: string): boolean {
  if (!token || typeof token !== 'string') {
    return false;
  }

  // JWT tem 3 partes separadas por ponto
  const parts = token.split('.');
  if (parts.length !== 3) {
    return false;
  }

  // Cada parte deve ser base64 válido
  try {
    parts.forEach(part => {
      if (!part || part.length === 0) {
        throw new Error('Empty part');
      }
      // Tenta decodificar base64 (com padding se necessário)
      const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
      atob(padded);
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Extrai o token de autenticação do request
 * Tenta primeiro o header Authorization, depois o cookie
 */
export function getTokenFromRequest(c: Context): string | null {
  // 1. Tenta header Authorization (preferido para APIs)
  const authHeader = c.req.header('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim();
    if (token && isValidTokenFormat(token)) {
      return token;
    }
  }

  // 2. Tenta cookie (para navegadores)
  const cookieHeader = c.req.header('Cookie');
  if (cookieHeader) {
    const cookies = parseCookies(cookieHeader);
    const accessTokenName = getCookieName('accessToken');
    const token = cookies[accessTokenName] || cookies['accessToken'];
    if (token && isValidTokenFormat(token)) {
      return token;
    }
  }

  return null;
}

/**
 * Extrai o refresh token do request
 * Tenta primeiro o header X-Refresh-Token, depois o cookie
 */
export function getRefreshTokenFromRequest(c: Context): string | null {
  // 1. Tenta header X-Refresh-Token
  const headerToken = c.req.header('X-Refresh-Token');
  if (headerToken && isValidTokenFormat(headerToken)) {
    return headerToken;
  }

  // 2. Tenta cookie
  const cookieHeader = c.req.header('Cookie');
  if (cookieHeader) {
    const cookies = parseCookies(cookieHeader);
    const refreshTokenName = getCookieName('refreshToken');
    const token = cookies[refreshTokenName] || cookies['refreshToken'];
    if (token && isValidTokenFormat(token)) {
      return token;
    }
  }

  return null;
}

/**
 * Define cookies de autenticação na resposta
 * Melhorado com validação e formatação correta
 */
export function setAuthCookies(
  c: Context,
  accessToken: string,
  refreshToken: string
): void {
  // Valida tokens antes de setar
  if (!accessToken || !refreshToken) {
    throw new Error('Tokens cannot be empty');
  }

  if (!isValidTokenFormat(accessToken) || !isValidTokenFormat(refreshToken)) {
    throw new Error('Invalid token format');
  }

  const accessCookieName = getCookieName('accessToken');
  const refreshCookieName = getCookieName('refreshToken');

  // Formata cookies corretamente
  const accessCookie = formatCookie(
    accessCookieName,
    accessToken,
    ACCESS_TOKEN_MAX_AGE
  );
  
  const refreshCookie = formatCookie(
    refreshCookieName,
    refreshToken,
    REFRESH_TOKEN_MAX_AGE
  );

  // Set-Cookie header suporta múltiplos cookies separados por vírgula
  c.header('Set-Cookie', [accessCookie, refreshCookie].join(', '));
}

/**
 * Remove cookies de autenticação
 */
export function clearAuthCookies(c: Context): void {
  const accessCookieName = getCookieName('accessToken');
  const refreshCookieName = getCookieName('refreshToken');

  const clearCookie = (name: string) => {
    return [
      `${name}=`,
      'HttpOnly',
      `Secure=${COOKIE_CONFIG.secure}`,
      `SameSite=${COOKIE_CONFIG.sameSite}`,
      'Path=/',
      'Max-Age=0',
      `Expires=${new Date(0).toUTCString()}`,
    ].join('; ');
  };

  c.header('Set-Cookie', [
    clearCookie(accessCookieName),
    clearCookie(refreshCookieName),
  ].join(', '));
}
