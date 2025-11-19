import { env } from '../../../../config/env';
import type { OAuthProvider, OAuthProviderName } from '../types';
import { GoogleProvider } from './google';
import { DiscordProvider } from './discord';
import { GitHubProvider } from './github';
import { OpenAuthProvider } from './openauth';

const providers = new Map<OAuthProviderName, OAuthProvider>();

/**
 * Registra um provider OAuth
 */
export function registerProvider(provider: OAuthProvider): void {
  providers.set(provider.name, provider);
}

/**
 * Obtém um provider pelo nome
 */
export function getProvider(name: OAuthProviderName): OAuthProvider | null {
  return providers.get(name) || null;
}

/**
 * Retorna todos os providers registrados
 */
export function getAllProviders(): OAuthProvider[] {
  return Array.from(providers.values());
}

/**
 * Retorna apenas providers que estão configurados (têm credenciais)
 */
export function getConfiguredProviders(): OAuthProvider[] {
  return getAllProviders().filter(p => p.isConfigured());
}

/**
 * Inicializa todos os providers baseado nas variáveis de ambiente
 * Deve ser chamado antes de iniciar o servidor
 */
export function initializeProviders(baseUrl: string): void {
  // Google
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    registerProvider(
      new GoogleProvider({
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        redirectUri: `${baseUrl}/api/auth/oauth/google/callback`,
        scopes: ['openid', 'email', 'profile'],
      })
    );
  }

  // Discord
  if (env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET) {
    registerProvider(
      new DiscordProvider({
        clientId: env.DISCORD_CLIENT_ID,
        clientSecret: env.DISCORD_CLIENT_SECRET,
        redirectUri: `${baseUrl}/api/auth/oauth/discord/callback`,
        scopes: ['identify', 'email'],
      })
    );
  }

  // GitHub
  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    registerProvider(
      new GitHubProvider({
        clientId: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET,
        redirectUri: `${baseUrl}/api/auth/oauth/github/callback`,
        scopes: ['user:email'],
      })
    );
  }

  // OpenAuth
  if (env.OPENAUTH_ISSUER_URL && env.OPENAUTH_CLIENT_ID) {
    registerProvider(
      new OpenAuthProvider({
        clientId: env.OPENAUTH_CLIENT_ID,
        clientSecret: env.OPENAUTH_CLIENT_SECRET || '',
        redirectUri: `${baseUrl}/api/auth/oauth/openauth/callback`,
        issuerUrl: env.OPENAUTH_ISSUER_URL,
        scopes: ['openid', 'email', 'profile'],
      })
    );
  }
}

