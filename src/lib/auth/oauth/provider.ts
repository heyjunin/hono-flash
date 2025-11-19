import type { OAuthProvider, OAuthProviderConfig, OAuthProviderName } from './types';

/**
 * Classe base abstrata para implementação de providers OAuth
 */
export abstract class BaseOAuthProvider implements OAuthProvider {
  abstract name: OAuthProviderName;
  protected config: OAuthProviderConfig;

  constructor(config: OAuthProviderConfig) {
    this.config = config;
  }

  abstract getAuthorizationUrl(state: string): string;
  abstract exchangeCode(code: string): Promise<import('./types').OAuthTokens>;
  abstract getUserInfo(accessToken: string): Promise<import('./types').OAuthUserInfo>;
  
  isConfigured(): boolean {
    return !!(
      this.config.clientId && 
      this.config.clientSecret && 
      this.config.redirectUri
    );
  }
}

