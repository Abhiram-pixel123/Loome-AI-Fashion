import { env } from '../../config/env.js';
import { MockProvider } from './mock.js';
import { RazorpayProvider } from './razorpay.js';
import type { PaymentProvider } from './provider.js';

export const mockProvider = new MockProvider(env.PAYMENT_SECRET || 'dev-mock-payment-secret');

export const paymentProvider: PaymentProvider =
  env.PAYMENT_PROVIDER === 'razorpay'
    ? new RazorpayProvider(env.PAYMENT_API_KEY, env.PAYMENT_SECRET, env.PAYMENT_WEBHOOK_SECRET)
    : mockProvider;
