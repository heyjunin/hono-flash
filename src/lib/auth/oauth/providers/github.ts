import { BaseOAuthProvider } from '../provider';
import type { OAuthUserInfo, OAuthTokens, OAuthProviderConfig } from '../types';

export class GitHubProvider extends BaseOAuthProvider {
  name = 'github' as const;

  getAuthorizationUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      scope: this.config.scopes?.join(' ') || 'user:email',
      state,
    });

    return `https://github.com/login/oauth/authorize?${params}`;
  }

  async exchangeCode(code: string): Promise<OAuthTokens> {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json',
      },
      body: new URLSearchParams({
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        code,
        redirect_uri: this.config.redirectUri,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to exchange code for tokens: ${error}`);
    }

    const data = await response.json();

    if (data.error) {
      throw new Error(`OAuth error: ${data.error_description || data.error}`);
    }

    // GitHub não retorna expires_in, então assumimos 1 hora
    const expiresAt = new Date(Date.now() + (3600 * 1000));

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token, // GitHub não fornece refresh token por padrão
      expiresAt,
      scope: data.scope,
    };
  }

  async getUserInfo(accessToken: string): Promise<OAuthUserInfo> {
    // Busca informações básicas do usuário
    const userResponse = await fetch('https://api.github.com/user', {
      headers: { 
        Authorization: `Bearer ${accessToken}`,
        'User-Agent': 'Hono-OAuth',
      },
    });

    if (!userResponse.ok) {
      const error = await userResponse.text();
      throw new Error(`Failed to fetch user info: ${error}`);
    }

    const userData = await userResponse.json();

    // Busca emails do usuário (pode ter múltiplos)
    const emailsResponse = await fetch('https://api.github.com/user/emails', {
      headers: { 
        Authorization: `Bearer ${accessToken}`,
        'User-Agent': 'Hono-OAuth',
      },
    });

    let email = userData.email;
    let emailVerified = false;

    if (emailsResponse.ok) {
      const emails = await emailsResponse.json();
      // Procura email primário e verificado
      const primaryEmail = emails.find((e: any) => e.primary && e.verified);
      if (primaryEmail) {
        email = primaryEmail.email;
        emailVerified = primaryEmail.verified;
      } else {
        // Fallback para primeiro email verificado
        const verifiedEmail = emails.find((e: any) => e.verified);
        if (verifiedEmail) {
          email = verifiedEmail.email;
          emailVerified = verifiedEmail.verified;
        }
      }
    }

    return {
      id: userData.id.toString(),
      email: email || `${userData.login}@users.noreply.github.com`,
      name: userData.name || userData.login,
      image: userData.avatar_url,
      emailVerified,
      username: userData.login,
    };
  }
}

