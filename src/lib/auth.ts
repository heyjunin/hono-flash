/**
 * Exportações de autenticação customizada
 * 
 * Este arquivo exporta tipos e helpers para compatibilidade
 * com o código existente que importa de "../lib/auth"
 */

export type { AuthType, SessionData, JWTPayload } from './auth/types';
export { authService } from '../services/auth.service';
export {
  createAccessToken,
  createRefreshToken,
  verifyToken,
  verifyRefreshToken,
} from './auth/jwt';
export { hashPassword, verifyPassword } from './auth/password';
export {
  getTokenFromRequest,
  getRefreshTokenFromRequest,
  setAuthCookies,
  clearAuthCookies,
} from './auth/session';
