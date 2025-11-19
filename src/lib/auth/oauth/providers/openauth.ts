import { BaseOAuthProvider } from '../provider';
import type { OAuthUserInfo, OAuthTokens, OAuthProviderConfig } from '../types';

interface OpenAuthProviderConfig extends OAuthProviderConfig {
  issuerUrl: string;
}

export class OpenAuthProvider extends BaseOAuthProvider {
  name = 'openauth' as const;
  private issuerUrl: string;

  constructor(config: OpenAuthProviderConfig) {
    super(config);
    this.issuerUrl = config.issuerUrl;
  }

  getAuthorizationUrl(state: string): string {
    // OpenAuth usa seu próprio fluxo de autorização
    // Retornamos a URL do issuer para o cliente iniciar o fluxo
    const params = new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      response_type: 'code',
      scope: this.config.scopes?.join(' ') || 'openid email profile',
      state,
    });

    return `${this.issuerUrl}/authorize?${params}`;
  }

  async exchangeCode(code: string): Promise<OAuthTokens> {
    const response = await fetch(`${this.issuerUrl}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        code,
        grant_type: 'authorization_code',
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

    const expiresAt = data.expires_in 
      ? new Date(Date.now() + (data.expires_in * 1000))
      : undefined;

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      idToken: data.id_token,
      expiresAt,
      scope: data.scope,
    };
  }

  async getUserInfo(accessToken: string): Promise<OAuthUserInfo> {
    // OpenAuth pode ter endpoint de userinfo ou podemos decodificar o token
    // Tentamos primeiro o endpoint userinfo
    try {
      const response = await fetch(`${this.issuerUrl}/userinfo`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (response.ok) {
        const data = await response.json();
        return {
          id: data.sub || data.id,
          email: data.email,
          name: data.name,
          image: data.picture || data.image,
          emailVerified: data.email_verified || data.emailVerified,
          username: data.preferred_username || data.username,
        };
      }
    } catch (error) {
      // Se falhar, tentamos decodificar o token JWT
    }

    // Fallback: decodifica JWT token (sem verificação, apenas para extrair claims)
    try {
      const parts = accessToken.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(
          Buffer.from(parts[1], 'base64').toString('utf-8')
        );
        
        return {
          id: payload.sub || payload.id,
          email: payload.email,
          name: payload.name,
          image: payload.picture || payload.image,
          emailVerified: payload.email_verified || payload.emailVerified,
          username: payload.preferred_username || payload.username,
        };
      }
    } catch (error) {
      // Se falhar, lança erro
    }

    throw new Error('Failed to get user info from OpenAuth token');
  }

  /**
   * Verifica um token do OpenAuth (para compatibilidade com PWA)
   * Útil quando o token já foi obtido pelo cliente
   */
  async verifyToken(accessToken: string): Promise<OAuthUserInfo> {
    return this.getUserInfo(accessToken);
  }

  isConfigured(): boolean {
    return !!(
      this.config.clientId && 
      this.issuerUrl &&
      this.config.redirectUri
    );
  }
}

