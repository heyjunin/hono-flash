import type { Context, Next } from "hono";
import { HTTPException } from "hono/http-exception";
import { ErrorCode } from "../utils/errorCodes";

/**
 * Middleware para limitar tamanho do body da requisição
 */
export function bodySizeLimitMiddleware(maxSize: number) {
  return async (c: Context, next: Next) => {
    const contentLength = c.req.header("content-length");

    if (contentLength) {
      const size = parseInt(contentLength, 10);
      if (size > maxSize) {
        const exception = new HTTPException(413 as any, {
          message: `Request body too large. Maximum size is ${maxSize} bytes`,
        });
        (exception as any).code = ErrorCode.REQUEST_TOO_LARGE;
        throw exception;
      }
    }

    await next();
  };
}
