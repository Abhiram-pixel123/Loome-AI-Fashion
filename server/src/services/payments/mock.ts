import { hmacSha256, randomToken, safeEqual } from '../../lib/crypto.js';
import type { PaymentProvider } from './provider.js';

/**
 * Development-only gateway that mimics Razorpay's signature scheme
 * (HMAC-SHA256 of "order_id|payment_id"). Refused in production by env.ts.
 */
export class MockProvider implements PaymentProvider {
  name = 'mock' as const;
  publicKey = 'mock_key';
  constructor(private secret: string) {}

  async createOrder(amount: number) {
    return { providerOrderId: `order_mock_${randomToken(10)}`, amount, currency: 'INR' };
  }
  /** Simulates the gateway completing a payment. */
  simulate(providerOrderId: string) {
    const providerPaymentId = `pay_mock_${randomToken(10)}`;
    return { providerPaymentId, signature: hmacSha256(`${providerOrderId}|${providerPaymentId}`, this.secret) };
  }
  verifySignature(orderId: string, paymentId: string, signature: string) {
    return safeEqual(hmacSha256(`${orderId}|${paymentId}`, this.secret), signature);
  }
  verifyWebhook(raw: Buffer, signature: string) {
    return safeEqual(hmacSha256(raw.toString('utf8'), this.secret), signature);
  }
  async refund() {
    return { providerRefundId: `rfnd_mock_${randomToken(10)}` };
  }
}
