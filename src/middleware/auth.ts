import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { ErrorCode } from '../utils/errorCodes';
import type { AppVariables, AuthType } from '../types';
import { authService } from '../services/auth.service';
import { getTokenFromRequest } from '../lib/auth/session';
import { checkPermission } from '../lib/permissions';

/**
 * Middleware de autenticação opcional
 *
 * Verifica se o usuário está autenticado e adiciona user e session ao contexto
 * Não bloqueia requisições não autenticadas (use requireAuth para isso)
 */
export async function authMiddleware(
  c: Context<{ Variables: AppVariables & AuthType }>,
  next: Next
) {
  try {
    const token = getTokenFromRequest(c);

    if (token) {
      const session = await authService.getSessionFromToken(token);
      if (session) {
        c.set('user', session.user);
        c.set('session', session.session);
      } else {
        c.set('user', null);
        c.set('session', null);
      }
    } else {
      c.set('user', null);
      c.set('session', null);
    }
  } catch (error) {
    // Em caso de erro, define como não autenticado mas não bloqueia
    c.set('user', null);
    c.set('session', null);
  }

  await next();
}

/**
 * Middleware de autenticação obrigatória
 *
 * Bloqueia requisições não autenticadas retornando 401
 */
export async function requireAuth(
  c: Context<{ Variables: AppVariables & AuthType }>,
  next: Next
) {
  try {
    const token = getTokenFromRequest(c);

    if (!token) {
      throw new HTTPException(401, {
        message: 'Authentication required',
        cause: { code: ErrorCode.UNAUTHORIZED },
      });
    }

    const session = await authService.getSessionFromToken(token);

    if (!session || !session.user) {
      throw new HTTPException(401, {
        message: 'Authentication required',
        cause: { code: ErrorCode.UNAUTHORIZED },
      });
    }

    c.set('user', session.user);
    c.set('session', session.session);
  } catch (error) {
    if (error instanceof HTTPException) {
      throw error;
    }
    throw new HTTPException(401, {
      message: 'Authentication required',
      cause: { code: ErrorCode.UNAUTHORIZED },
    });
  }

  await next();
}

/**
 * Middleware para verificar se o usuário é admin
 *
 * Requer autenticação e verifica se o usuário tem role de admin
 */
export async function requireAdmin(
  c: Context<{ Variables: AppVariables & AuthType }>,
  next: Next
) {
  // Primeiro verifica autenticação
  await requireAuth(c, async () => {});

  const user = c.get('user');

  if (!user) {
    throw new HTTPException(403, {
      message: 'Admin access required',
      cause: { code: ErrorCode.FORBIDDEN },
    });
  }

  // Verifica se o usuário tem role admin
  const userRole = user.role;
  if (userRole !== 'admin') {
    throw new HTTPException(403, {
      message: 'Admin access required',
      cause: { code: ErrorCode.FORBIDDEN },
    });
  }

  await next();
}

/**
 * Middleware para verificar se o usuário tem uma permissão específica
 *
 * @param resource - Recurso a verificar (ex: "lead", "organization")
 * @param action - Ação a verificar (ex: "create", "delete")
 */
export function requirePermission(resource: string, action: string) {
  return async (
    c: Context<{ Variables: AppVariables & AuthType }>,
    next: Next
  ) => {
    // Primeiro verifica autenticação
    await requireAuth(c, async () => {});

    const user = c.get('user');

    if (!user) {
      throw new HTTPException(403, {
        message: 'Permission denied',
        cause: { code: ErrorCode.FORBIDDEN },
      });
    }

    // Verifica se o usuário tem a permissão específica
    const hasPermission = checkPermission(user.role || null, resource, action);

    if (!hasPermission) {
      throw new HTTPException(403, {
        message: `Permission denied: ${resource}:${action}`,
        cause: { code: ErrorCode.FORBIDDEN },
      });
    }

    await next();
  };
}

/**
 * Middleware para verificar se o usuário tem um role específico
 *
 * @param roleName - Nome do role a verificar (ex: "admin", "moderator", "manager")
 */
export function requireRole(roleName: string) {
  return async (
    c: Context<{ Variables: AppVariables & AuthType }>,
    next: Next
  ) => {
    // Primeiro verifica autenticação
    await requireAuth(c, async () => {});

    const user = c.get('user');

    if (!user) {
      throw new HTTPException(403, {
        message: 'Role required',
        cause: { code: ErrorCode.FORBIDDEN },
      });
    }

    // Verifica se o usuário tem o role especificado
    const userRole = user.role;

    if (userRole !== roleName) {
      throw new HTTPException(403, {
        message: `Role '${roleName}' required`,
        cause: { code: ErrorCode.FORBIDDEN },
      });
    }

    await next();
  };
}
