export interface CreatedGatewayOrder {
  providerOrderId: string;
  amount: number;
  currency: string;
}

export interface PaymentProvider {
  name: 'mock' | 'razorpay';
  /** Public key id the browser checkout needs (never the secret). */
  publicKey: string;
  createOrder(amountPaise: number, receipt: string): Promise<CreatedGatewayOrder>;
  /** Server-side signature verification of a checkout callback. */
  verifySignature(providerOrderId: string, providerPaymentId: string, signature: string): boolean;
  verifyWebhook(rawBody: Buffer, signature: string): boolean;
  refund(providerPaymentId: string, amountPaise: number): Promise<{ providerRefundId: string }>;
}
