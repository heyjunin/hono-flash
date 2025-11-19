import { env } from "../config/env";
import { queueEmail } from "../queue/email.queue";
import { logger } from "../utils/logger";

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export class EmailService {
  private enabled: boolean;
  private from: string;
  private provider: "console" | "resend" | "sendgrid";
  private frontendUrl: string;

  constructor() {
    this.enabled = env.EMAIL_ENABLED === "true";
    this.from = env.EMAIL_FROM || "noreply@example.com";
    this.provider =
      (env.EMAIL_PROVIDER as "console" | "resend" | "sendgrid") || "console";
    this.frontendUrl = env.FRONTEND_URL || "http://localhost:3000";
  }

  /**
   * Envia um email usando o provedor configurado
   * Por padrão, envia diretamente (para manter compatibilidade)
   * Use queueEmail() para adicionar à fila
   */
  async send(options: EmailOptions): Promise<boolean> {
    return await this.sendDirect(options);
  }

  /**
   * Envia email diretamente (usado pelo worker)
   * Não adiciona à fila
   */
  async sendDirect(options: EmailOptions): Promise<boolean> {
    if (!this.enabled) {
      logger.debug(
        { to: options.to, subject: options.subject },
        "Email disabled, logging to console"
      );
      this.logToConsole(options);
      return true;
    }

    try {
      switch (this.provider) {
        case "resend":
          return await this.sendViaResend(options);
        case "sendgrid":
          return await this.sendViaSendGrid(options);
        case "console":
        default:
          this.logToConsole(options);
          return true;
      }
    } catch (error) {
      logger.error({ error, to: options.to }, "Failed to send email");
      // Em desenvolvimento, loga mesmo em caso de erro
      if (env.NODE_ENV === "development") {
        this.logToConsole(options);
      }
      return false;
    }
  }

  /**
   * Adiciona email à fila para processamento em background
   * Em caso de falha (ex: Redis não disponível), faz fallback para envio direto
   */
  async queueEmail(
    type: "verification" | "password-reset",
    options: EmailOptions
  ): Promise<boolean> {
    try {
      await queueEmail(type, options);
      return true;
    } catch (error) {
      logger.warn(
        { error, to: options.to },
        "Failed to queue email, falling back to direct send"
      );
      // Em caso de falha na fila (ex: Redis não disponível em testes),
      // faz fallback para envio direto
      return await this.sendDirect(options);
    }
  }

  /**
   * Envia email via Resend
   */
  private async sendViaResend(options: EmailOptions): Promise<boolean> {
    if (!env.RESEND_API_KEY) {
      logger.warn("RESEND_API_KEY not configured, falling back to console");
      this.logToConsole(options);
      return true;
    }

    try {
      // Dynamic import para não quebrar se não estiver instalado
      const { Resend } = await import("resend");
      const resend = new Resend(env.RESEND_API_KEY);

      await resend.emails.send({
        from: this.from,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
      });

      logger.info(
        { to: options.to, subject: options.subject },
        "Email sent via Resend"
      );
      return true;
    } catch (error) {
      logger.error({ error }, "Failed to send email via Resend");
      throw error;
    }
  }

  /**
   * Envia email via SendGrid
   */
  private async sendViaSendGrid(options: EmailOptions): Promise<boolean> {
    if (!env.SENDGRID_API_KEY) {
      logger.warn("SENDGRID_API_KEY not configured, falling back to console");
      this.logToConsole(options);
      return true;
    }

    try {
      // Dynamic import para não quebrar se não estiver instalado
      const sgMail = await import("@sendgrid/mail");
      sgMail.default.setApiKey(env.SENDGRID_API_KEY);

      await sgMail.default.send({
        from: this.from,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text || options.html.replace(/<[^>]*>/g, ""),
      });

      logger.info(
        { to: options.to, subject: options.subject },
        "Email sent via SendGrid"
      );
      return true;
    } catch (error) {
      logger.error({ error }, "Failed to send email via SendGrid");
      throw error;
    }
  }

  /**
   * Loga email no console (desenvolvimento)
   */
  private logToConsole(options: EmailOptions): void {
    console.log("\n=== EMAIL (NOT SENT) ===");
    console.log(`To: ${options.to}`);
    console.log(`From: ${this.from}`);
    console.log(`Subject: ${options.subject}`);
    console.log(`\n${options.text || options.html.replace(/<[^>]*>/g, "")}`);
    console.log("========================\n");
  }

  /**
   * Gera template HTML para reset de senha
   */
  generatePasswordResetEmail(token: string, email: string): EmailOptions {
    const resetUrl = `${
      this.frontendUrl
    }/reset-password?token=${token}&email=${encodeURIComponent(email)}`;

    return {
      to: email,
      subject: "Reset your password",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
          <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
            <h1 style="color: #2563eb;">Reset Your Password</h1>
            <p>You requested to reset your password. Click the button below to create a new password:</p>
            <p style="text-align: center; margin: 30px 0;">
              <a href="${resetUrl}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
                Reset Password
              </a>
            </p>
            <p>Or copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #666; font-size: 12px;">${resetUrl}</p>
            <p style="color: #666; font-size: 12px; margin-top: 30px;">
              This link will expire in 1 hour. If you didn't request this, please ignore this email.
            </p>
          </div>
        </body>
        </html>
      `,
      text: `Reset your password by clicking this link: ${resetUrl}\n\nThis link will expire in 1 hour.`,
    };
  }

  /**
   * Gera template HTML para verificação de email
   */
  generateEmailVerificationEmail(token: string, email: string): EmailOptions {
    const verifyUrl = `${
      this.frontendUrl
    }/verify-email?token=${token}&email=${encodeURIComponent(email)}`;

    return {
      to: email,
      subject: "Verify your email address",
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
          <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
            <h1 style="color: #2563eb;">Verify Your Email</h1>
            <p>Thank you for signing up! Please verify your email address by clicking the button below:</p>
            <p style="text-align: center; margin: 30px 0;">
              <a href="${verifyUrl}" style="background-color: #2563eb; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
                Verify Email
              </a>
            </p>
            <p>Or copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #666; font-size: 12px;">${verifyUrl}</p>
            <p style="color: #666; font-size: 12px; margin-top: 30px;">
              This link will expire in 24 hours. If you didn't create an account, please ignore this email.
            </p>
          </div>
        </body>
        </html>
      `,
      text: `Verify your email by clicking this link: ${verifyUrl}\n\nThis link will expire in 24 hours.`,
    };
  }
}

export const emailService = new EmailService();
