export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const Errors = {
  badRequest: (message: string, details?: unknown) => new AppError(message, 400, 'BAD_REQUEST', details),
  unauthorized: (message = 'Authentication required') => new AppError(message, 401, 'UNAUTHORIZED'),
  forbidden: (message = 'You do not have permission to perform this action') =>
    new AppError(message, 403, 'FORBIDDEN'),
  notFound: (message = 'Resource not found') => new AppError(message, 404, 'NOT_FOUND'),
  conflict: (message: string, details?: unknown) => new AppError(message, 409, 'CONFLICT', details),
  tooMany: (message = 'Too many requests, please try again later') =>
    new AppError(message, 429, 'RATE_LIMITED'),
  serviceUnavailable: (message = 'Service temporarily unavailable') =>
    new AppError(message, 503, 'SERVICE_UNAVAILABLE'),
};
