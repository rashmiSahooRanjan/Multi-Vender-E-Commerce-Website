import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors.js';
import { env } from '../config/env.js';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      error: {
        code: err.code,
        ...(err.details ? { details: err.details } : {}),
      },
    });
  }

  if (err instanceof ZodError) {
    const details = err.errors.map((e) => ({ path: e.path.join('.'), message: e.message }));
    const summary = details.map((d) => (d.path ? `${d.path}: ${d.message}` : d.message)).join('; ');
    return res.status(400).json({
      success: false,
      message: summary || 'Validation failed',
      error: {
        code: 'VALIDATION_ERROR',
        details,
      },
    });
  }

  const mongooseErr = err as { code?: number; name?: string; message?: string; keyValue?: Record<string, unknown> };
  if (mongooseErr?.code === 11000) {
    const fields = Object.keys(mongooseErr.keyValue || {});
    return res.status(409).json({
      success: false,
      message: `Duplicate value for ${fields.join(', ') || 'unique field'}`,
      error: { code: 'DUPLICATE_KEY', details: mongooseErr.keyValue },
    });
  }

  if (mongooseErr?.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid resource identifier format',
      error: { code: 'INVALID_ID' },
    });
  }

  console.error('[Error]', err);
  return res.status(500).json({
    success: false,
    message: env.isProduction ? 'An unexpected internal error occurred' : (err as Error)?.message || 'Internal error',
    error: { code: 'INTERNAL_ERROR' },
  });
}
