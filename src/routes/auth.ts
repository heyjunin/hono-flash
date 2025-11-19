import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import {
  clearAuthCookies,
  getRefreshTokenFromRequest,
  getTokenFromRequest,
  setAuthCookies,
} from "../lib/auth/session";
import type { AuthType } from "../lib/auth/types";
import { authService } from "../services/auth.service";
import { ErrorCode } from "../utils/errorCodes";
import { logger } from "../utils/logger";

// Schemas de validação
const signUpSchema = z.object({
  email: z.string().email("Invalid email format"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().min(1, "Name is required"),
  role: z.enum(["admin", "moderator", "manager", "user"]).optional(),
});

const signInSchema = z.object({
  email: z.string().email("Invalid email format"),
  password: z.string().min(1, "Password is required"),
});

const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email format"),
});

const resetPasswordSchema = z.object({
  email: z.string().email("Invalid email format"),
  token: z.string().min(1, "Token is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

const verifyEmailSchema = z.object({
  email: z.string().email("Invalid email format"),
  token: z.string().min(1, "Token is required"),
});

const resendVerificationSchema = z.object({
  email: z.string().email("Invalid email format"),
});

export const authRoutes = new Hono<{ Variables: AuthType }>({
  strict: false,
});

/**
 * POST /api/auth/sign-up
 * Cria uma nova conta de usuário
 */
authRoutes.post("/sign-up", async (c) => {
  try {
    const body = await c.req.json();
    const validated = signUpSchema.parse(body);

    const result = await authService.signUp(
      validated.email,
      validated.password,
      validated.name,
      validated.role
    );

    // Define cookies HTTP-only
    setAuthCookies(
      c,
      (result as any).accessToken,
      (result as any).refreshToken
    );

    return c.json(
      {
        user: {
          id: result.user.id,
          email: result.user.email,
          name: result.user.name,
          role: result.user.role,
        },
      },
      201
    );
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      throw new HTTPException(400, {
        message: "Validation error",
        cause: {
          code: ErrorCode.VALIDATION_ERROR,
          errors: error.errors,
        },
      });
    }

    if (error.message === "User already exists") {
      throw new HTTPException(409, {
        message: error.message,
        cause: { code: ErrorCode.BAD_REQUEST },
      });
    }

    logger.error({ error }, "Sign up error");
    throw new HTTPException(500, {
      message: "Failed to create account",
      cause: { code: ErrorCode.INTERNAL_SERVER_ERROR },
    });
  }
});

/**
 * POST /api/auth/sign-in
 * Autentica um usuário e cria sessão
 */
authRoutes.post("/sign-in", async (c) => {
  try {
    const body = await c.req.json();
    const validated = signInSchema.parse(body);

    const result = await authService.signIn(
      validated.email,
      validated.password
    );

    // Define cookies HTTP-only
    setAuthCookies(
      c,
      (result as any).accessToken,
      (result as any).refreshToken
    );

    return c.json({
      user: {
        id: result.user.id,
        email: result.user.email,
        name: result.user.name,
        role: result.user.role,
      },
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      throw new HTTPException(400, {
        message: "Validation error",
        cause: {
          code: ErrorCode.VALIDATION_ERROR,
          errors: error.errors,
        },
      });
    }

    if (error.message === "Invalid credentials") {
      throw new HTTPException(401, {
        message: error.message,
        cause: { code: ErrorCode.UNAUTHORIZED },
      });
    }

    logger.error({ error }, "Sign in error");
    throw new HTTPException(500, {
      message: "Failed to authenticate",
      cause: { code: ErrorCode.INTERNAL_SERVER_ERROR },
    });
  }
});

/**
 * POST /api/auth/sign-out
 * Invalida a sessão atual (logout)
 */
authRoutes.post("/sign-out", async (c) => {
  try {
    const token = getTokenFromRequest(c);

    if (token) {
      const session = await authService.getSessionFromToken(token);
      if (session?.session?.id) {
        await authService.signOut(session.session.id);
      }
    }

    // Limpa cookies
    clearAuthCookies(c);

    return c.json({ message: "Signed out successfully" });
  } catch (error) {
    logger.error({ error }, "Sign out error");
    // Limpa cookies mesmo em caso de erro
    clearAuthCookies(c);
    return c.json({ message: "Signed out" });
  }
});

/**
 * GET /api/auth/session
 * Retorna a sessão atual do usuário
 */
authRoutes.get("/session", async (c) => {
  try {
    const token = getTokenFromRequest(c);

    if (!token) {
      return c.json({ user: null, session: null });
    }

    const session = await authService.getSessionFromToken(token);
    if (!session) {
      return c.json({ user: null, session: null });
    }

    return c.json({
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        role: session.user.role,
        emailVerified: session.user.emailVerified,
        image: session.user.image,
        username: session.user.username,
      },
      session: {
        id: session.session.id,
        expiresAt: session.session.expiresAt,
        activeOrganizationId: session.session.activeOrganizationId || null,
      },
    });
  } catch (error) {
    logger.error({ error }, "Get session error");
    return c.json({ user: null, session: null });
  }
});

/**
 * POST /api/auth/refresh
 * Renova o access token usando o refresh token
 */
authRoutes.post("/refresh", async (c) => {
  try {
    const refreshToken = getRefreshTokenFromRequest(c);

    if (!refreshToken) {
      throw new HTTPException(401, {
        message: "Refresh token required",
        cause: { code: ErrorCode.UNAUTHORIZED },
      });
    }

    const result = await authService.refreshAccessToken(refreshToken);
    if (!result) {
      throw new HTTPException(401, {
        message: "Invalid or expired refresh token",
        cause: { code: ErrorCode.UNAUTHORIZED },
      });
    }

    // Atualiza cookies com novos tokens (incluindo refresh token rotacionado)
    setAuthCookies(c, result.accessToken, result.refreshToken);

    return c.json({
      accessToken: result.accessToken,
    });
  } catch (error) {
    if (error instanceof HTTPException) {
      throw error;
    }
    logger.error({ error }, "Refresh token error");
    throw new HTTPException(500, {
      message: "Failed to refresh token",
      cause: { code: ErrorCode.INTERNAL_SERVER_ERROR },
    });
  }
});

/**
 * POST /api/auth/forgot-password
 * Solicita reset de senha (envia email com token)
 */
authRoutes.post("/forgot-password", async (c) => {
  try {
    const body = await c.req.json();
    const validated = forgotPasswordSchema.parse(body);

    await authService.forgotPassword(validated.email);

    // Sempre retorna sucesso por segurança (não revela se email existe)
    return c.json({
      message:
        "If an account exists with this email, a password reset link has been sent.",
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      throw new HTTPException(400, {
        message: "Validation error",
        cause: {
          code: ErrorCode.VALIDATION_ERROR,
          errors: error.errors,
        },
      });
    }

    logger.error({ error }, "Forgot password error");
    // Sempre retorna sucesso por segurança
    return c.json({
      message:
        "If an account exists with this email, a password reset link has been sent.",
    });
  }
});

/**
 * POST /api/auth/reset-password
 * Reseta senha usando token
 */
authRoutes.post("/reset-password", async (c) => {
  try {
    const body = await c.req.json();
    const validated = resetPasswordSchema.parse(body);

    await authService.resetPassword(
      validated.email,
      validated.token,
      validated.password
    );

    return c.json({
      message: "Password reset successfully",
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      throw new HTTPException(400, {
        message: "Validation error",
        cause: {
          code: ErrorCode.VALIDATION_ERROR,
          errors: error.errors,
        },
      });
    }

    if (
      error.message === "Invalid token" ||
      error.message === "Invalid or expired token"
    ) {
      throw new HTTPException(400, {
        message: error.message,
        cause: { code: ErrorCode.BAD_REQUEST },
      });
    }

    logger.error({ error }, "Reset password error");
    throw new HTTPException(500, {
      message: "Failed to reset password",
      cause: { code: ErrorCode.INTERNAL_SERVER_ERROR },
    });
  }
});

/**
 * POST /api/auth/verify-email
 * Verifica email usando token
 */
authRoutes.post("/verify-email", async (c) => {
  try {
    const body = await c.req.json();
    const validated = verifyEmailSchema.parse(body);

    await authService.verifyEmail(validated.email, validated.token);

    return c.json({
      message: "Email verified successfully",
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      throw new HTTPException(400, {
        message: "Validation error",
        cause: {
          code: ErrorCode.VALIDATION_ERROR,
          errors: error.errors,
        },
      });
    }

    if (
      error.message === "Invalid token" ||
      error.message === "Invalid or expired token"
    ) {
      throw new HTTPException(400, {
        message: error.message,
        cause: { code: ErrorCode.BAD_REQUEST },
      });
    }

    logger.error({ error }, "Verify email error");
    throw new HTTPException(500, {
      message: "Failed to verify email",
      cause: { code: ErrorCode.INTERNAL_SERVER_ERROR },
    });
  }
});

/**
 * POST /api/auth/resend-verification
 * Reenvia email de verificação
 */
authRoutes.post("/resend-verification", async (c) => {
  try {
    const body = await c.req.json();
    const validated = resendVerificationSchema.parse(body);

    await authService.resendVerificationEmail(validated.email);

    // Sempre retorna sucesso por segurança
    return c.json({
      message:
        "If an account exists and is not verified, a verification email has been sent.",
    });
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      throw new HTTPException(400, {
        message: "Validation error",
        cause: {
          code: ErrorCode.VALIDATION_ERROR,
          errors: error.errors,
        },
      });
    }

    if (error.message === "Email already verified") {
      throw new HTTPException(400, {
        message: error.message,
        cause: { code: ErrorCode.BAD_REQUEST },
      });
    }

    logger.error({ error }, "Resend verification error");
    // Sempre retorna sucesso por segurança
    return c.json({
      message:
        "If an account exists and is not verified, a verification email has been sent.",
    });
  }
});

export type AuthRoutesType = typeof authRoutes;
