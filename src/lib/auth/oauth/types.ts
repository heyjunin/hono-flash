/**
 * Tipos e interfaces para sistema OAuth multi-provider
 */

export type OAuthProviderName = 
  | 'google' 
  | 'discord' 
  | 'github' 
  | 'openauth'
  | 'credential';

export interface OAuthUserInfo {
  id: string;
  email: string;
  name: string;
  image?: string | null;
  emailVerified?: boolean;
  username?: string | null;
}

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  expiresAt?: Date;
  scope?: string;
}

export interface OAuthProviderConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  scopes?: string[];
}

export interface OAuthProvider {
  name: OAuthProviderName;
  getAuthorizationUrl(state: string): string;
  exchangeCode(code: string): Promise<OAuthTokens>;
  getUserInfo(accessToken: string): Promise<OAuthUserInfo>;
  refreshToken?(refreshToken: string): Promise<OAuthTokens>;
  isConfigured(): boolean;
}

