import crypto from 'crypto';
import { env } from '../config/env.js';
import { Errors } from '../utils/errors.js';
import { generateCode } from '../utils/jwt.js';

export interface PaymentIntentResult {
  provider: 'razorpay' | 'simulator' | 'cod';
  providerOrderId: string;
  amount: number;
  currency: string;
  keyId?: string;
  simulatorMode: boolean;
}

export function createPaymentOrder(amountINR: number, method: string): PaymentIntentResult {
  if (method === 'cod') {
    return {
      provider: 'cod',
      providerOrderId: generateCode('COD'),
      amount: Math.round(amountINR * 100),
      currency: 'INR',
      simulatorMode: false,
    };
  }

  if (env.PAYMENT_PROVIDER === 'razorpay' && env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) {
    return {
      provider: 'razorpay',
      providerOrderId: generateCode('order_rzp', 14),
      amount: Math.round(amountINR * 100),
      currency: 'INR',
      keyId: env.RAZORPAY_KEY_ID,
      simulatorMode: false,
    };
  }

  if (!env.ALLOW_PAYMENT_SIMULATOR) {
    throw Errors.serviceUnavailable('Payment provider is not configured for production');
  }

  return {
    provider: 'simulator',
    providerOrderId: generateCode('SIM_ORD', 12),
    amount: Math.round(amountINR * 100),
    currency: 'INR',
    simulatorMode: true,
  };
}

export function verifyPaymentSignature(params: {
  provider: 'razorpay' | 'simulator' | 'cod';
  providerOrderId: string;
  providerPaymentId: string;
  signature?: string;
}): boolean {
  if (params.provider === 'cod') return true;

  if (params.provider === 'razorpay' && env.RAZORPAY_KEY_SECRET) {
    if (!params.signature) return false;
    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${params.providerOrderId}|${params.providerPaymentId}`)
      .digest('hex');
    try {
      return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(params.signature));
    } catch {
      return false;
    }
  }

  if (params.provider === 'simulator') {
    if (!env.ALLOW_PAYMENT_SIMULATOR) return false;
    return Boolean(params.providerOrderId && params.providerPaymentId);
  }

  return false;
}

export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  if (!env.RAZORPAY_WEBHOOK_SECRET) {
    return env.ALLOW_PAYMENT_SIMULATOR;
  }
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}
