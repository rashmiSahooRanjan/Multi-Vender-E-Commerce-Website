import jwt, { type SignOptions } from 'jsonwebtoken';
import crypto from 'crypto';
import type { UserRole } from '@mosaicmarket/shared';
import { env } from '../config/env.js';

export interface TokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
  sid?: string;
}

export function signAccessToken(payload: TokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: 'mosaicmarket-ai',
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
}

export function signRefreshToken(payload: TokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
    issuer: 'mosaicmarket-ai',
    jwtid: crypto.randomUUID(),
  };
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, options);
}

export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: 'mosaicmarket-ai' }) as TokenPayload;
}

export function verifyRefreshToken(token: string): TokenPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET, { issuer: 'mosaicmarket-ai' }) as TokenPayload;
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateOtp(length = 6): string {
  const digits = '0123456789';
  let otp = '';
  for (let i = 0; i < length; i++) {
    otp += digits[crypto.randomInt(0, digits.length)];
  }
  return otp;
}

export function generateCode(prefix: string, length = 8): string {
  return `${prefix}-${crypto.randomBytes(Math.ceil(length / 2)).toString('hex').slice(0, length).toUpperCase()}`;
}
