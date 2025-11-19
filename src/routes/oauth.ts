import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { nanoid } from "nanoid";
import { getProvider, getConfiguredProviders } from "../lib/auth/oauth/providers";
import type { OAuthProviderName } from "../lib/auth/oauth/types";
import { authService } from "../services/auth.service";
import { setAuthCookies } from "../lib/auth/session";
import { logger } from "../utils/logger";
import { ErrorCode } from "../utils/errorCodes";
import type { AuthType } from "../lib/auth/types";
import { env } from "../config/env";

export const oauthRoutes = new Hono<{ Variables: AuthType }>({
  strict: false,
});

/**
 * GET /api/auth/oauth/providers
 * Lista todos os providers OAuth configurados
 */
oauthRoutes.get("/providers", (c) => {
  const providers = getConfiguredProviders().map((p) => ({
    name: p.name,
    enabled: p.isConfigured(),
  }));

  return c.json({ providers });
});

/**
 * GET /api/auth/oauth/:provider/authorize
 * Inicia fluxo OAuth com o provider especificado
 */
oauthRoutes.get("/:provider/authorize", async (c) => {
  const providerName = c.req.param("provider") as OAuthProviderName;
  const provider = getProvider(providerName);

  if (!provider || !provider.isConfigured()) {
    throw new HTTPException(400, {
      message: `OAuth provider '${providerName}' is not configured`,
      cause: { code: ErrorCode.BAD_REQUEST },
    });
  }

  // Gera state para CSRF protection
  const state = nanoid(32);

  // Armazena state em cookie httpOnly
  const isProduction = process.env.NODE_ENV === "production";
  c.header(
    "Set-Cookie",
    `oauth_state=${state}; HttpOnly; Secure=${isProduction}; SameSite=Lax; Path=/; Max-Age=600`
  );

  const authUrl = provider.getAuthorizationUrl(state);
  return c.redirect(authUrl);
});

/**
 * GET /api/auth/oauth/:provider/callback
 * Callback OAuth - processa código e cria sessão
 */
oauthRoutes.get("/:provider/callback", async (c) => {
  const providerName = c.req.param("provider") as OAuthProviderName;
  const code = c.req.query("code");
  const state = c.req.query("state");
  // Extrai cookie manualmente do header
  const cookieHeader = c.req.header("Cookie") || "";
  const cookies = Object.fromEntries(
    cookieHeader.split("; ").map((c) => {
      const [key, ...values] = c.split("=");
      return [key, values.join("=")];
    })
  );
  const storedState = cookies["oauth_state"] || null;

  if (!code) {
    throw new HTTPException(400, {
      message: "Missing authorization code",
      cause: { code: ErrorCode.BAD_REQUEST },
    });
  }

  // Verifica state (CSRF protection)
  if (!state || state !== storedState) {
    throw new HTTPException(400, {
      message: "Invalid state parameter",
      cause: { code: ErrorCode.BAD_REQUEST },
    });
  }

  const provider = getProvider(providerName);
  if (!provider || !provider.isConfigured()) {
    throw new HTTPException(400, {
      message: `OAuth provider '${providerName}' is not configured`,
      cause: { code: ErrorCode.BAD_REQUEST },
    });
  }

  try {
    // Exchange code for tokens
    const tokens = await provider.exchangeCode(code);

    // Get user info
    const userInfo = await provider.getUserInfo(tokens.accessToken);

    // Create or update user and account
    const sessionData = await authService.signInWithOAuth(
      providerName,
      userInfo,
      tokens
    );

    // Clear OAuth state cookie
    const isProduction = process.env.NODE_ENV === "production";
    c.header(
      "Set-Cookie",
      `oauth_state=; HttpOnly; Secure=${isProduction}; SameSite=Lax; Path=/; Max-Age=0`
    );

    // Set auth cookies
    setAuthCookies(
      c,
      (sessionData as any).accessToken,
      (sessionData as any).refreshToken
    );

    // Redirect to frontend
    // Redirect to frontend
    const frontendUrl = env.FRONTEND_URL || "http://localhost:3000";
    return c.redirect(`${frontendUrl}/auth/callback?success=true`);
  } catch (error: any) {
    logger.error({ error, provider: providerName }, "OAuth callback error");

    const frontendUrl = env.FRONTEND_URL || "http://localhost:3000";
    return c.redirect(
      `${frontendUrl}/auth/callback?error=${encodeURIComponent(
        error.message || "Authentication failed"
      )}`
    );
  }
});

