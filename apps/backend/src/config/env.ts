import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';
const renderUrl = process.env.RENDER_EXTERNAL_URL?.trim().replace(/\/+$/, '');
const defaultFrontendUrl = renderUrl || 'http://localhost:5173';
const defaultBackendUrl = renderUrl || 'http://localhost:5000';
const parseBoolFlag = (raw: string | undefined, fallback: boolean) =>
  raw !== undefined && raw !== '' ? raw.toLowerCase() === 'true' : fallback;

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  isProduction,
  isTest: process.env.NODE_ENV === 'test',
  PORT: Number(process.env.PORT || 5000),
  FRONTEND_URL: process.env.FRONTEND_URL || defaultFrontendUrl,
  BACKEND_URL: process.env.BACKEND_URL || defaultBackendUrl,
  CORS_ORIGINS: (
    process.env.CORS_ORIGINS ||
    (renderUrl ? renderUrl : 'http://localhost:5173,http://127.0.0.1:5173')
  )
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  MONGODB_URI: process.env.MONGODB_URI || '',
  USE_IN_MEMORY_DB: process.env.USE_IN_MEMORY_DB !== 'false',
  AUTO_SEED_IN_MEMORY: process.env.AUTO_SEED_IN_MEMORY !== 'false',

  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET ||
    (isProduction
      ? (() => {
          throw new Error('JWT_ACCESS_SECRET is required in production');
        })()
      : 'mosaicmarket-dev-access-secret-key-min-32-chars-change-in-prod'),
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET ||
    (isProduction
      ? (() => {
          throw new Error('JWT_REFRESH_SECRET is required in production');
        })()
      : 'mosaicmarket-dev-refresh-secret-key-min-32-chars-change-in-prod'),
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '30m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  COOKIE_SECURE: process.env.COOKIE_SECURE === 'true' || isProduction,
  COOKIE_SAME_SITE: (process.env.COOKIE_SAME_SITE as 'lax' | 'strict' | 'none') || 'lax',

  AI_SERVICE_URL: process.env.AI_SERVICE_URL || 'http://localhost:8000',
  AI_SERVICE_TIMEOUT_MS: Number(process.env.AI_SERVICE_TIMEOUT_MS || 5000),
  AI_ENGINE_MODE: process.env.AI_ENGINE_MODE || 'auto',

  PAYMENT_PROVIDER: process.env.PAYMENT_PROVIDER || 'simulator',
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  ALLOW_PAYMENT_SIMULATOR: parseBoolFlag(process.env.ALLOW_PAYMENT_SIMULATOR, !isProduction),

  UPLOAD_DIR: process.env.UPLOAD_DIR || path.resolve(__dirname, '../../uploads'),
  MAX_UPLOAD_MB: Number(process.env.MAX_UPLOAD_MB || 5),
  ENABLE_DEMO_ACCOUNTS: parseBoolFlag(process.env.ENABLE_DEMO_ACCOUNTS, !isProduction),
  ALLOW_ADMIN_SIGNUP: parseBoolFlag(process.env.ALLOW_ADMIN_SIGNUP, !isProduction),
  ADMIN_SETUP_CODE: process.env.ADMIN_SETUP_CODE || (isProduction ? '' : 'MOSAIC-ADMIN-2026'),
};
