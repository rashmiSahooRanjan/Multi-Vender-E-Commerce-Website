import type { Request, Response, NextFunction } from 'express';
import { ADMIN_ROLES, type UserRole } from '@mosaicmarket/shared';
import { verifyAccessToken, type TokenPayload } from '../utils/jwt.js';
import { Errors } from '../utils/errors.js';
import { User } from '../models/index.js';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        name: string;
        role: UserRole;
        isDemo: boolean;
      };
      authPayload?: TokenPayload;
    }
  }
}

/**
 * Data isolation rule:
 * - Guest (unauthenticated / initial landing): shows demo catalog (`isDemo: true`)
 * - Signed in with Demo credential (`isDemo: true`): shows demo data (`isDemo: true`)
 * - Signed in with Original/Real account (`isDemo: false`): shows strictly original data (`isDemo: { $ne: true }`)
 */
export function isDemoScope(req: Request): boolean {
  if (!req.user) return true;
  return req.user.isDemo === true;
}

export function getDemoFilter(req: Request): { isDemo: true | { $ne: true } } {
  return isDemoScope(req) ? { isDemo: true } : { isDemo: { $ne: true } };
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies?.mm_access_token) {
    return String(req.cookies.mm_access_token);
  }
  return null;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(Errors.unauthorized('Authentication token required'));
    }

    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub).select('email name role status isDemo').lean();
    if (!user || user.status !== 'active') {
      return next(Errors.unauthorized('Account is inactive or no longer exists'));
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      isDemo: Boolean(user.isDemo),
    };
    req.authPayload = payload;
    next();
  } catch {
    next(Errors.unauthorized('Invalid or expired access token'));
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    if (!token) return next();
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub).select('email name role status isDemo').lean();
    if (user && user.status === 'active') {
      req.user = {
        id: user._id.toString(),
        email: user.email,
        name: user.name,
        role: user.role,
        isDemo: Boolean(user.isDemo),
      };
      req.authPayload = payload;
    }
  } catch {
    // ignore invalid optional token
  }
  next();
}

export function requireRoles(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(Errors.unauthorized());
    }
    if (!roles.includes(req.user.role)) {
      return next(Errors.forbidden(`Role '${req.user.role}' cannot access this resource`));
    }
    next();
  };
}

export const requireAdmin = requireRoles(...ADMIN_ROLES);
export const requireSeller = requireRoles('seller', 'super_admin');
export const requireDelivery = requireRoles('delivery_partner', 'super_admin', 'operations_manager');
