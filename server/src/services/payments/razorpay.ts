import { hmacSha256, safeEqual } from '../../lib/crypto.js';
import type { PaymentProvider } from './provider.js';

/**
 * Razorpay adapter (UPI, cards, net banking are handled inside Razorpay
 * Checkout — LOOME never sees or stores card data).
 * Docs: https://razorpay.com/docs/payments/server-integration/
 * Status: implemented against the documented REST API, not yet exercised
 * against live test keys in this repo.
 */
export class RazorpayProvider implements PaymentProvider {
  name = 'razorpay' as const;
  constructor(public publicKey: string, private secret: string, private webhookSecret: string) {}

  private async call<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(`https://api.razorpay.com/v1${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${this.publicKey}:${this.secret}`).toString('base64')}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Razorpay ${path} failed: ${res.status}`);
    return (await res.json()) as T;
  }

  async createOrder(amount: number, receipt: string) {
    const o = await this.call<{ id: string; amount: number; currency: string }>('/orders', { amount, currency: 'INR', receipt });
    return { providerOrderId: o.id, amount: o.amount, currency: o.currency };
  }
  verifySignature(orderId: string, paymentId: string, signature: string) {
    return safeEqual(hmacSha256(`${orderId}|${paymentId}`, this.secret), signature);
  }
  verifyWebhook(raw: Buffer, signature: string) {
    return !!this.webhookSecret && safeEqual(hmacSha256(raw.toString('utf8'), this.webhookSecret), signature);
  }
  async refund(paymentId: string, amount: number) {
    const r = await this.call<{ id: string }>(`/payments/${paymentId}/refund`, { amount });
    return { providerRefundId: r.id };
  }
}
