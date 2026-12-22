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

export async function createPaymentOrder(
  amountINR: number,
  method: string,
  receipt?: string
): Promise<PaymentIntentResult> {
  if (method === 'cod') {
    return {
      provider: 'cod',
      providerOrderId: generateCode('COD'),
      amount: Math.round(amountINR * 100),
      currency: 'INR',
      simulatorMode: false,
    };
  }

  const amountPaise = Math.max(100, Math.round(amountINR * 100));

  // Use real Razorpay Orders API when configured (skip outbound HTTP inside automated unit tests)
  if (!env.isTest && env.PAYMENT_PROVIDER === 'razorpay' && env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET) {
    const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const resp = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: (receipt || generateCode('RCP', 10)).slice(0, 40),
        payment_capture: 1,
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      console.error('[Razorpay Order Error]', resp.status, errText);
      throw Errors.serviceUnavailable(
        'Could not initialize Razorpay checkout. Please verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
      );
    }

    const rzpOrder = (await resp.json()) as { id: string; amount: number; currency: string };
    return {
      provider: 'razorpay',
      providerOrderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency || 'INR',
      keyId: env.RAZORPAY_KEY_ID,
      simulatorMode: false,
    };
  }

  if (!env.ALLOW_PAYMENT_SIMULATOR && !env.isTest) {
    throw Errors.serviceUnavailable('Payment provider is not configured for production');
  }

  return {
    provider: 'simulator',
    providerOrderId: generateCode('SIM_ORD', 12),
    amount: amountPaise,
    currency: 'INR',
    simulatorMode: true,
  };
}

export function getPublicPaymentConfig() {
  const razorpayReady = Boolean(
    env.PAYMENT_PROVIDER === 'razorpay' && env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET
  );
  return {
    provider: razorpayReady ? 'razorpay' : 'simulator',
    mode: env.RAZORPAY_KEY_ID.startsWith('rzp_live_') ? 'live' : 'test',
    razorpayEnabled: razorpayReady,
    keyId: razorpayReady ? env.RAZORPAY_KEY_ID : null,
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
