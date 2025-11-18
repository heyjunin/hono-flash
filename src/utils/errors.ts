import { HTTPException } from 'hono/http-exception';
import { ZodError } from 'zod';
import { logger } from './logger';
import { ErrorCode } from './errorCodes';

export class AppError extends Error {
  constructor(
    message: string,
    public statusCode: number = 500,
    public code: string = ErrorCode.INTERNAL_SERVER_ERROR
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function handleError(error: unknown): HTTPException & { code?: string } {
  // Trata erros de validação do Zod
  if (error instanceof ZodError) {
    const messages = error.issues.map((issue) => {
      const path = issue.path.join('.');
      return `${path}: ${issue.message}`;
    });
    const exception = new HTTPException(400 as any, {
      message: 'Validation error',
      cause: { errors: messages, details: error.issues },
    });
    (exception as any).code = ErrorCode.VALIDATION_ERROR;
    return exception;
  }

  if (error instanceof AppError) {
    const exception = new HTTPException(error.statusCode as any, { message: error.message });
    (exception as any).code = error.code;
    return exception;
  }

  if (error instanceof HTTPException) {
    // Se já tem código, mantém; senão adiciona baseado no status
    if (!(error as any).code) {
      const code = getErrorCodeFromStatus(error.status);
      if (code) {
        (error as any).code = code;
      }
    }
    return error;
  }

  // Log apenas erros não esperados
  if (error instanceof Error && error.name !== 'ZodError') {
    logger.error({ error }, 'Unhandled error');
  }

  if (error instanceof Error) {
    const exception = new HTTPException(500 as any, { message: 'Internal server error' });
    (exception as any).code = ErrorCode.INTERNAL_SERVER_ERROR;
    return exception;
  }

  const exception = new HTTPException(500 as any, { message: 'Unknown error occurred' });
  (exception as any).code = ErrorCode.INTERNAL_SERVER_ERROR;
  return exception;
}

function getErrorCodeFromStatus(status: number): ErrorCode | undefined {
  switch (status) {
    case 400:
      return ErrorCode.BAD_REQUEST;
    case 401:
      return ErrorCode.UNAUTHORIZED;
    case 403:
      return ErrorCode.FORBIDDEN;
    case 404:
      return ErrorCode.NOT_FOUND;
    case 409:
      return ErrorCode.DUPLICATE_LEAD;
    case 413:
      return ErrorCode.REQUEST_TOO_LARGE;
    case 429:
      return ErrorCode.RATE_LIMIT_EXCEEDED;
    case 500:
      return ErrorCode.INTERNAL_SERVER_ERROR;
    default:
      return undefined;
  }
}

