import app from '../../src/index';

/**
 * Helper para fazer requisições HTTP usando o app do Hono
 */
async function makeRequest(
  path: string,
  options: {
    method?: string;
    headers?: HeadersInit;
    body?: string;
  } = {}
): Promise<Response> {
  const url = new URL(path, 'http://localhost');
  const request = new Request(url.toString(), {
    method: options.method || 'GET',
    headers: options.headers,
    body: options.body,
  });

  return app.fetch(request);
}

/**
 * Helper para autenticar um usuário e retornar o access token
 *
 * @param email - Email do usuário
 * @param password - Senha do usuário
 * @returns Access token JWT para usar nos headers
 */
export async function signInUser(
  email: string,
  password: string
): Promise<string> {
  const res = await makeRequest('/api/auth/sign-in', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      password,
    }),
  });

  // Lê o body primeiro (antes de verificar status)
  const bodyText = await res.text();
  let bodyData: any = null;
  try {
    bodyData = JSON.parse(bodyText);
  } catch {
    // Ignora erro de parsing
  }

  if (res.status !== 200) {
    throw new Error(
      `Failed to sign in: ${res.status} - ${JSON.stringify(bodyData || bodyText)}`
    );
  }

  // Tenta extrair o token do cookie primeiro
  const setCookieHeader = res.headers.get('set-cookie');
  if (setCookieHeader) {
    // set-cookie pode ter múltiplos cookies separados por vírgula
    // Procura pelo accessToken em todos os cookies
    const cookies = setCookieHeader.split(',').map(c => c.trim());
    for (const cookie of cookies) {
      const cookieMatch = cookie.match(/accessToken=([^;]+)/);
      if (cookieMatch && cookieMatch[1]) {
        return cookieMatch[1];
      }
    }
  }

  // Se não encontrou no cookie, tenta no body
  if (bodyData && bodyData.accessToken) {
    return bodyData.accessToken;
  }

  throw new Error('No access token returned from sign-in');
}

/**
 * Helper para obter headers com token de autenticação
 *
 * @param token - Access token JWT retornado por signInUser
 * @returns Headers com Authorization Bearer token
 */
export function getAuthHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
  };
}

/**
 * Helper para fazer sign out de um usuário
 *
 * @param token - Access token JWT
 */
export async function signOutUser(token: string): Promise<void> {
  const res = await makeRequest('/api/auth/sign-out', {
    method: 'POST',
    headers: getAuthHeaders(token),
  });

  if (res.status !== 200) {
    throw new Error(`Failed to sign out: ${res.status}`);
  }
}

/**
 * Helper para obter a sessão atual de um usuário
 *
 * @param token - Access token JWT
 * @returns Dados da sessão ou null se não autenticado
 */
export async function getSession(token: string) {
  const res = await makeRequest('/api/auth/session', {
    method: 'GET',
    headers: getAuthHeaders(token),
  });

  if (res.status === 200) {
    const data = await res.json();
    // Se retornou null, significa que não está autenticado
    if (data.user === null) {
      return null;
    }
    return data;
  }

  return null;
}

/**
 * Helper para obter a primeira organização de um usuário
 *
 * @param token - Access token JWT
 * @returns ID da primeira organização ou null se não tiver organizações
 */
export async function getOrganizationId(token: string): Promise<string | null> {
  const res = await makeRequest('/api/organizations', {
    method: 'GET',
    headers: getAuthHeaders(token),
  });

  if (res.status === 200) {
    const data = await res.json();
    if (data.organizations && data.organizations.length > 0) {
      return data.organizations[0].id;
    }
  }

  return null;
}

/**
 * Helper para trocar organização ativa na sessão
 *
 * @param token - Access token JWT
 * @param orgId - ID da organização para ativar
 */
export async function switchOrganization(token: string, orgId: string): Promise<void> {
  const res = await makeRequest(`/api/organizations/${orgId}/switch`, {
    method: 'POST',
    headers: getAuthHeaders(token),
  });

  if (res.status !== 200) {
    const bodyText = await res.text();
    throw new Error(`Failed to switch organization: ${res.status} - ${bodyText}`);
  }
}

/**
 * Helper para obter headers com token de autenticação e organização opcional
 *
 * @param token - Access token JWT
 * @param orgId - ID da organização (opcional, adiciona header X-Organization-Id)
 * @returns Headers com Authorization Bearer token e opcionalmente X-Organization-Id
 */
export function getAuthHeadersWithOrg(token: string, orgId?: string): HeadersInit {
  const headers: HeadersInit = {
    Authorization: `Bearer ${token}`,
  };

  if (orgId) {
    headers['X-Organization-Id'] = orgId;
  }

  return headers;
}
