import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { account, session, user } from "../../auth-schema";
import { env } from "../config/env";
import { db } from "../db/client";
import {
  createAccessToken,
  createRefreshToken,
  verifyRefreshToken,
  verifyToken,
} from "../lib/auth/jwt";
import { hashPassword, verifyPassword } from "../lib/auth/password";
import type { SessionData } from "../lib/auth/types";
import type { OAuthProviderName, OAuthUserInfo, OAuthTokens } from "../lib/auth/oauth/types";
import {
  createVerificationToken,
  deleteVerificationToken,
  verifyToken as verifyVerificationToken,
} from "../lib/auth/verification";
import { logger } from "../utils/logger";
import { emailService } from "./email.service";

export class AuthService {
  /**
   * Cria um novo usuário e sessão
   */
  async signUp(
    email: string,
    password: string,
    name: string,
    role?: string
  ): Promise<SessionData> {
    // Verifica se usuário já existe
    const existingUsers = await db
      .select()
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    if (existingUsers.length > 0) {
      throw new Error("User already exists");
    }

    // Hash da senha
    const hashedPassword = await hashPassword(password);

    const userId = nanoid();
    const now = new Date();

    // Cria usuário e account (sequencialmente, pois neon-http não suporta transações)
    // Cria usuário
    await db.insert(user).values({
      id: userId,
      email,
      name,
      emailVerified: false,
      role: role || null,
      createdAt: now,
      updatedAt: now,
    });

    // Cria account (email/password)
    await db.insert(account).values({
      id: nanoid(),
      accountId: email,
      providerId: "credential",
      userId: userId,
      password: hashedPassword,
      createdAt: now,
      updatedAt: now,
    });

    // Cria sessão
    const sessionData = await this.createSession(userId);

    // Se verificação de email está habilitada, envia email de verificação
    if (env.EMAIL_VERIFICATION_ENABLED === "true") {
      try {
        const token = await createVerificationToken(
          email,
          "email-verification"
        );
        const emailOptions = emailService.generateEmailVerificationEmail(
          token,
          email
        );
        await emailService.queueEmail('verification', emailOptions);
        logger.info({ email }, "Verification email queued");
      } catch (error) {
        // Não falha o sign-up se o email falhar
        logger.error({ error, email }, "Failed to queue verification email");
      }
    } else {
      // Se verificação não está habilitada, marca como verificado automaticamente
      await db
        .update(user)
        .set({ emailVerified: true, updatedAt: new Date() })
        .where(eq(user.id, userId));
    }

    return sessionData;
  }

  /**
   * Autentica um usuário e cria sessão
   */
  async signIn(email: string, password: string): Promise<SessionData> {
    // Busca usuário
    const users = await db
      .select()
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    if (users.length === 0) {
      throw new Error("Invalid credentials");
    }

    const userData = users[0];

    // Busca account
    const accounts = await db
      .select()
      .from(account)
      .where(
        and(
          eq(account.userId, userData.id),
          eq(account.providerId, "credential")
        )
      )
      .limit(1);

    if (accounts.length === 0 || !accounts[0].password) {
      throw new Error("Invalid credentials");
    }

    // Verifica senha
    const isValid = await verifyPassword(accounts[0].password, password);
    if (!isValid) {
      throw new Error("Invalid credentials");
    }

    // Cria sessão
    return this.createSession(userData.id);
  }

  /**
   * Cria uma nova sessão no banco e retorna tokens
   */
  async createSession(userId: string): Promise<SessionData> {
    const sessionId = nanoid();
    const sessionToken = nanoid(); // Token único para refresh
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 dias
    const now = new Date();

    // Busca dados do usuário
    const users = await db
      .select()
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (users.length === 0) {
      throw new Error("User not found");
    }

    const userData = users[0];

    // Cria sessão no banco
    await db.insert(session).values({
      id: sessionId,
      userId,
      token: sessionToken,
      expiresAt,
      createdAt: now,
      updatedAt: now,
    });

    // Cria tokens JWT
    const accessToken = await createAccessToken({
      userId,
      sessionId,
      email: userData.email,
      role: userData.role || undefined,
    });

    const refreshToken = await createRefreshToken(sessionId);

    return {
      user: {
        id: userData.id,
        email: userData.email,
        name: userData.name,
        emailVerified: userData.emailVerified,
        image: userData.image,
        username: userData.username,
        role: userData.role,
        createdAt: userData.createdAt,
        updatedAt: userData.updatedAt,
      },
      session: {
        id: sessionId,
        userId,
        token: sessionToken,
        expiresAt,
        createdAt: now,
        updatedAt: now,
        ipAddress: null,
        userAgent: null,
      },
      // Adiciona tokens para facilitar uso nas rotas
      accessToken,
      refreshToken,
    } as SessionData & { accessToken: string; refreshToken: string };
  }

  /**
   * Valida token e retorna dados da sessão
   */
  async getSessionFromToken(token: string): Promise<SessionData | null> {
    const payload = await verifyToken(token);
    if (!payload) {
      return null;
    }

    // Busca sessão no banco
    const sessions = await db
      .select()
      .from(session)
      .where(eq(session.id, payload.sessionId))
      .limit(1);

    if (sessions.length === 0) {
      return null;
    }

    const sessionData = sessions[0];

    // Verifica se sessão expirou
    if (new Date(sessionData.expiresAt) < new Date()) {
      return null;
    }

    // Busca usuário
    const users = await db
      .select()
      .from(user)
      .where(eq(user.id, sessionData.userId))
      .limit(1);

    if (users.length === 0) {
      return null;
    }

    const userData = users[0];

    return {
      user: {
        id: userData.id,
        email: userData.email,
        name: userData.name,
        emailVerified: userData.emailVerified,
        image: userData.image,
        username: userData.username,
        role: userData.role,
        createdAt: userData.createdAt,
        updatedAt: userData.updatedAt,
      },
      session: {
        id: sessionData.id,
        userId: sessionData.userId,
        token: sessionData.token,
        expiresAt: sessionData.expiresAt,
        createdAt: sessionData.createdAt,
        updatedAt: sessionData.updatedAt,
        ipAddress: sessionData.ipAddress,
        userAgent: sessionData.userAgent,
        activeOrganizationId: sessionData.activeOrganizationId || null,
      },
    };
  }

  /**
   * Renova access token usando refresh token
   * Mantido para compatibilidade - usa rotação internamente
   */
  async refreshAccessToken(refreshToken: string): Promise<{
    accessToken: string;
    refreshToken: string;
    session: SessionData["session"];
  } | null> {
    const result = await this.refreshAccessTokenWithRotation(refreshToken);
    if (!result) {
      return null;
    }
    return {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      session: result.session,
    };
  }

  /**
   * Renova access token com rotação de refresh token
   * Implementa refresh token rotation para segurança
   */
  async refreshAccessTokenWithRotation(
    refreshToken: string
  ): Promise<{
    accessToken: string;
    refreshToken: string; // Novo refresh token
    session: SessionData["session"];
  } | null> {
    const payload = await verifyRefreshToken(refreshToken);
    if (!payload) {
      return null;
    }

    // Busca sessão no banco
    const sessions = await db
      .select()
      .from(session)
      .where(eq(session.id, payload.sessionId))
      .limit(1);

    if (sessions.length === 0) {
      return null;
    }

    const sessionData = sessions[0];

    // Verifica se sessão expirou
    if (new Date(sessionData.expiresAt) < new Date()) {
      return null;
    }

    // Busca usuário
    const users = await db
      .select()
      .from(user)
      .where(eq(user.id, sessionData.userId))
      .limit(1);

    if (users.length === 0) {
      return null;
    }

    const userData = users[0];

    // Gera novo session token (rotação)
    const newSessionToken = nanoid();
    const now = new Date();
    
    // Atualiza sessão com novo token
    await db
      .update(session)
      .set({
        token: newSessionToken,
        updatedAt: now,
      })
      .where(eq(session.id, sessionData.id));

    // Cria novos tokens
    const accessToken = await createAccessToken({
      userId: userData.id,
      sessionId: sessionData.id,
      email: userData.email,
      role: userData.role || undefined,
    });

    const newRefreshToken = await createRefreshToken(sessionData.id);

    return {
      accessToken,
      refreshToken: newRefreshToken,
      session: {
        id: sessionData.id,
        userId: sessionData.userId,
        token: newSessionToken,
        expiresAt: sessionData.expiresAt,
        createdAt: sessionData.createdAt,
        updatedAt: now,
        ipAddress: sessionData.ipAddress,
        userAgent: sessionData.userAgent,
      },
    };
  }

  /**
   * Invalida uma sessão (logout)
   */
  async signOut(sessionId: string): Promise<void> {
    await db.delete(session).where(eq(session.id, sessionId));
  }

  /**
   * Solicita reset de senha (forgot password)
   * Gera token e envia email
   */
  async forgotPassword(email: string): Promise<void> {
    // Verifica se usuário existe
    const users = await db
      .select()
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    // Por segurança, não revela se o email existe ou não
    // Sempre retorna sucesso, mas só envia email se usuário existir
    if (users.length === 0) {
      logger.debug({ email }, "Password reset requested for non-existent user");
      return;
    }

    // Gera token de reset
    const token = await createVerificationToken(email, "password-reset", 1);

    // Envia email
    const emailOptions = emailService.generatePasswordResetEmail(token, email);
    await emailService.queueEmail('password-reset', emailOptions);

    logger.info({ email }, "Password reset email queued");
  }

  /**
   * Reseta senha usando token
   */
  async resetPassword(
    email: string,
    token: string,
    newPassword: string
  ): Promise<void> {
    // Verifica se usuário existe
    const users = await db
      .select()
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    if (users.length === 0) {
      throw new Error("Invalid token");
    }

    // Verifica token
    const isValid = await verifyVerificationToken(
      email,
      token,
      "password-reset"
    );

    if (!isValid) {
      throw new Error("Invalid or expired token");
    }

    // Hash da nova senha
    const hashedPassword = await hashPassword(newPassword);

    // Atualiza senha
    await db
      .update(account)
      .set({
        password: hashedPassword,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(account.userId, users[0].id),
          eq(account.providerId, "credential")
        )
      );

    // Remove token usado
    await deleteVerificationToken(email, token, "password-reset");

    logger.info({ email }, "Password reset successfully");
  }

  /**
   * Verifica email usando token
   */
  async verifyEmail(email: string, token: string): Promise<void> {
    // Verifica se usuário existe
    const users = await db
      .select()
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    if (users.length === 0) {
      throw new Error("Invalid token");
    }

    // Verifica token
    const isValid = await verifyVerificationToken(
      email,
      token,
      "email-verification"
    );

    if (!isValid) {
      throw new Error("Invalid or expired token");
    }

    // Marca email como verificado
    await db
      .update(user)
      .set({
        emailVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(user.id, users[0].id));

    // Remove token usado
    await deleteVerificationToken(email, token, "email-verification");

    logger.info({ email }, "Email verified successfully");
  }

  /**
   * Reenvia email de verificação
   */
  async resendVerificationEmail(email: string): Promise<void> {
    // Verifica se usuário existe
    const users = await db
      .select()
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    if (users.length === 0) {
      // Por segurança, não revela se o email existe
      return;
    }

    // Verifica se já está verificado
    if (users[0].emailVerified) {
      throw new Error("Email already verified");
    }

    // Gera novo token
    const token = await createVerificationToken(
      email,
      "email-verification",
      24
    );

    // Envia email
    const emailOptions = emailService.generateEmailVerificationEmail(
      token,
      email
    );
    await emailService.queueEmail('verification', emailOptions);

    logger.info({ email }, "Verification email queued");
  }

  /**
   * Cria um usuário programaticamente (para seeders)
   * Similar ao signUp mas retorna apenas o usuário
   */
  async createUser(
    email: string,
    password: string,
    name: string,
    role?: string
  ): Promise<{ id: string; email: string; name: string; role: string | null }> {
    const hashedPassword = await hashPassword(password);
    const userId = nanoid();
    const now = new Date();

    // Cria usuário e account (sequencialmente, pois neon-http não suporta transações)
    await db.insert(user).values({
      id: userId,
      email,
      name,
      emailVerified: false,
      role: role || null,
      createdAt: now,
      updatedAt: now,
    });

    await db.insert(account).values({
      id: nanoid(),
      accountId: email,
      providerId: "credential",
      userId: userId,
      password: hashedPassword,
      createdAt: now,
      updatedAt: now,
    });

    const users = await db
      .select()
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    return {
      id: users[0].id,
      email: users[0].email,
      name: users[0].name,
      role: users[0].role,
    };
  }

  /**
   * Autentica ou cria usuário via OAuth provider
   */
  async signInWithOAuth(
    providerName: OAuthProviderName,
    userInfo: OAuthUserInfo,
    tokens: OAuthTokens
  ): Promise<SessionData & { accessToken: string; refreshToken: string }> {
    // Busca usuário por email
    const users = await db
      .select()
      .from(user)
      .where(eq(user.email, userInfo.email))
      .limit(1);

    let userId: string;

    if (users.length > 0) {
      // Usuário existe - atualiza dados se necessário
      userId = users[0].id;

      await db
        .update(user)
        .set({
          name: userInfo.name,
          image: userInfo.image || users[0].image,
          emailVerified: userInfo.emailVerified ?? users[0].emailVerified,
          updatedAt: new Date(),
        })
        .where(eq(user.id, userId));
    } else {
      // Cria novo usuário
      userId = nanoid();
      const now = new Date();

      await db.insert(user).values({
        id: userId,
        email: userInfo.email,
        name: userInfo.name,
        emailVerified: userInfo.emailVerified ?? true, // OAuth providers já verificam email
        image: userInfo.image,
        username: userInfo.username,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Busca ou cria account OAuth
    const accounts = await db
      .select()
      .from(account)
      .where(
        and(
          eq(account.userId, userId),
          eq(account.providerId, providerName)
        )
      )
      .limit(1);

    const now = new Date();

    if (accounts.length > 0) {
      // Atualiza account existente
      await db
        .update(account)
        .set({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken || accounts[0].refreshToken,
          idToken: tokens.idToken || accounts[0].idToken,
          accessTokenExpiresAt: tokens.expiresAt,
          scope: tokens.scope,
          updatedAt: now,
        })
        .where(eq(account.id, accounts[0].id));
    } else {
      // Cria nova account
      await db.insert(account).values({
        id: nanoid(),
        accountId: userInfo.id, // ID do provider
        providerId: providerName,
        userId,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        idToken: tokens.idToken,
        accessTokenExpiresAt: tokens.expiresAt,
        scope: tokens.scope,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Cria sessão (já retorna com accessToken e refreshToken)
    const sessionData = await this.createSession(userId);
    return sessionData as SessionData & { accessToken: string; refreshToken: string };
  }
}

export const authService = new AuthService();
