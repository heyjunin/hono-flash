/**
 * Sistema de permissões standalone
 * Define recursos, ações e roles sem dependências externas
 */

/**
 * Define os recursos e ações disponíveis no sistema de permissões
 *
 * Recursos:
 * - user: Gerenciamento de usuários
 * - session: Gerenciamento de sessões
 * - lead: Gerenciamento de leads da aplicação
 * - organization: Gerenciamento de organizações
 */
export const statement = {
  user: ['create', 'read', 'update', 'delete', 'list'] as const,
  session: ['create', 'read', 'update', 'delete', 'list'] as const,
  lead: ['create', 'read', 'update', 'delete', 'list'] as const,
  organization: ['create', 'update', 'delete', 'manage-members'] as const,
} as const;

/**
 * Tipo para recursos
 */
export type Resource = keyof typeof statement;

/**
 * Tipo para ações de um recurso
 */
export type Action<T extends Resource> = (typeof statement)[T][number];

/**
 * Mapa de permissões por role
 * Cada role tem um conjunto de recursos e ações permitidas
 */
const rolePermissions: Record<
  string,
  Partial<Record<Resource, readonly string[]>>
> = {
  // Admin: Acesso total a todos os recursos
  admin: {
    user: ['create', 'read', 'update', 'delete', 'list'],
    session: ['create', 'read', 'update', 'delete', 'list'],
    lead: ['create', 'read', 'update', 'delete', 'list'],
    organization: ['create', 'update', 'delete', 'manage-members'],
  },

  // Moderator: Pode gerenciar leads e organizações, mas não usuários
  moderator: {
    lead: ['create', 'read', 'update', 'delete', 'list'],
    organization: ['create', 'update', 'manage-members'],
  },

  // Manager: Pode criar/gerenciar leads e organizações, visualizar usuários
  manager: {
    lead: ['create', 'read', 'update', 'list'],
    organization: ['create', 'update', 'manage-members'],
    user: ['list'],
  },

  // User: Apenas leitura de leads próprios, sem acesso a admin
  user: {
    lead: ['read'],
  },
};

/**
 * Verifica se um role tem permissão para uma ação em um recurso
 *
 * @param role - Role do usuário (pode ser null para usuários não autenticados)
 * @param resource - Recurso a verificar
 * @param action - Ação a verificar
 * @returns true se o role tem permissão, false caso contrário
 */
export function checkPermission(
  role: string | null | undefined,
  resource: Resource,
  action: string
): boolean {
  // Se não tem role, não tem permissão
  if (!role) {
    return false;
  }

  // Busca permissões do role
  const permissions = rolePermissions[role];
  if (!permissions) {
    return false;
  }

  // Verifica se o recurso está nas permissões do role
  const resourcePermissions = permissions[resource];
  if (!resourcePermissions) {
    return false;
  }

  // Verifica se a ação está permitida
  return resourcePermissions.includes(action);
}

/**
 * Obtém todas as permissões de um role
 *
 * @param role - Role do usuário
 * @returns Mapa de recursos e ações permitidas
 */
export function getRolePermissions(
  role: string | null | undefined
): Partial<Record<Resource, readonly string[]>> {
  if (!role) {
    return {};
  }

  return rolePermissions[role] || {};
}

/**
 * Verifica se um role tem acesso a um recurso (qualquer ação)
 *
 * @param role - Role do usuário
 * @param resource - Recurso a verificar
 * @returns true se o role tem acesso ao recurso
 */
export function hasResourceAccess(
  role: string | null | undefined,
  resource: Resource
): boolean {
  if (!role) {
    return false;
  }

  const permissions = rolePermissions[role];
  return permissions ? resource in permissions : false;
}

/**
 * Roles disponíveis no sistema
 */
export const roles = {
  admin: 'admin',
  moderator: 'moderator',
  manager: 'manager',
  user: 'user',
} as const;

export type Role = (typeof roles)[keyof typeof roles];
