import { describe, it, expect, beforeAll } from 'vitest';
import { client, login } from './helpers.js';

type C = Awaited<ReturnType<typeof client>>;

async function addressId(c: C) {
  return (await c.get('/api/me/addresses')).body.addresses[0].id as string;
}

async function payFor(c: C, key: string) {
  const co = await c.post('/api/payments/checkout', { addressId: await addressId(c), idempotencyKey: key });
  expect(co.status).toBe(201);
  const sim = await c.post('/api/payments/mock/complete', { providerOrderId: co.body.providerOrderId, method: 'upi', outcome: 'success' });
  const v = await c.post('/api/payments/verify', { providerOrderId: co.body.providerOrderId, providerPaymentId: sim.body.providerPaymentId, signature: sim.body.signature, method: 'upi' });
  expect(v.status).toBe(200);
  return { checkout: co.body, orders: v.body.orders as { id: string; status: string }[] };
}

describe('cart → checkout → payment → production → review', () => {
  let customer: C;
  let seller: C;
  let product: { id: string; basePrice: number; options: { id: string; type: string; priceDelta: number }[]; sizes: string[] };

  beforeAll(async () => {
    customer = await login('priya@example.com');
    seller = await login('ananya.studio@example.com');
    const anon = await client();
    const res = await anon.get('/api/products/' + (await anon.get('/api/products?q=Ikat Panelled Kurti')).body.items[0].slug);
    product = res.body.product;
  });

  it('computes price on the server from selected options', async () => {
    const fabric = product.options.find((o) => o.type === 'FABRIC' && o.priceDelta > 0)!;
    const emb = product.options.find((o) => o.type === 'EMBROIDERY' && o.priceDelta > 0)!;
    const res = await customer.post('/api/me/cart', { productId: product.id, size: 'M', optionIds: [fabric.id, emb.id], quantity: 1, unitPrice: 1 });
    expect(res.status).toBe(201);
    const line = res.body.lines.at(-1);
    expect(line.unitPrice).toBe(product.basePrice + fabric.priceDelta + emb.priceDelta);
  });

  it('rejects two options of the same type and foreign option ids', async () => {
    const fabrics = product.options.filter((o) => o.type === 'FABRIC');
    expect((await customer.post('/api/me/cart', { productId: product.id, size: 'M', optionIds: [fabrics[0].id, fabrics[1].id] })).status).toBe(400);
    expect((await customer.post('/api/me/cart', { productId: product.id, size: 'M', optionIds: ['00000000-0000-4000-8000-000000000000'] })).status).toBe(400);
  });

  it('rejects forged payment signatures and protects against duplicate checkout', async () => {
    const aId = await addressId(customer);
    const co = await customer.post('/api/payments/checkout', { addressId: aId, idempotencyKey: 'dup-key-12345' });
    expect(co.status).toBe(201);
    const again = await customer.post('/api/payments/checkout', { addressId: aId, idempotencyKey: 'dup-key-12345' });
    expect(again.body.paymentId).toBe(co.body.paymentId);

    const bad = await customer.post('/api/payments/verify', { providerOrderId: co.body.providerOrderId, providerPaymentId: 'pay_forged_123', signature: 'a'.repeat(64) });
    expect(bad.status).toBe(400);

    const sim = await customer.post('/api/payments/mock/complete', { providerOrderId: co.body.providerOrderId, method: 'card', outcome: 'success' });
    const ok = await customer.post('/api/payments/verify', { providerOrderId: co.body.providerOrderId, providerPaymentId: sim.body.providerPaymentId, signature: sim.body.signature });
    expect(ok.status).toBe(200);
    expect(ok.body.orders[0].status).toBe('PAYMENT_CONFIRMED');
    const replay = await customer.post('/api/payments/verify', { providerOrderId: co.body.providerOrderId, providerPaymentId: sim.body.providerPaymentId, signature: sim.body.signature });
    expect(replay.body.alreadyProcessed).toBe(true);
    expect((await customer.get('/api/me/cart')).body.lines).toHaveLength(0);
  });

  it('runs the production lifecycle with enforced transitions', async () => {
    await customer.post('/api/me/cart', { productId: product.id, size: 'S' });
    const { orders } = await payFor(customer, 'lifecycle-key-1');
    const id = orders[0].id;

    // review before delivery is blocked
    expect((await customer.post(`/api/orders/${id}/reviews`, { productId: product.id, rating: 5 })).status).toBe(400);
    // skipping stages is blocked
    expect((await seller.post(`/api/orders/${id}/status`, { status: 'SHIPPED' })).status).toBe(400);
    // customers cannot drive production
    expect((await customer.post(`/api/orders/${id}/status`, { status: 'SELLER_ACCEPTED' })).status).toBe(403);
    // another seller cannot see it
    const other = await login('rohan.label@example.com');
    expect((await other.get(`/api/orders/${id}`)).status).toBe(404);

    for (const s of ['SELLER_ACCEPTED', 'MATERIAL_PREPARATION', 'CUTTING', 'STITCHING', 'QUALITY_CHECK', 'PACKAGING']) {
      const r = await seller.post(`/api/orders/${id}/status`, { status: s });
      expect(r.status, s).toBe(200);
    }
    expect((await seller.post(`/api/orders/${id}/status`, { status: 'SHIPPED' })).status).toBe(400); // tracking required
    expect((await seller.post(`/api/orders/${id}/status`, { status: 'SHIPPED', trackingCarrier: 'Demo Courier', trackingNumber: 'TRK123' })).status).toBe(200);
    expect((await customer.post(`/api/orders/${id}/confirm-delivery`)).status).toBe(200);

    const detail = await customer.get(`/api/orders/${id}`);
    expect(detail.body.order.status).toBe('DELIVERED');
    expect(detail.body.order.stages.map((s: { status: string }) => s.status)).toContain('QUALITY_CHECK');
    expect(detail.body.order.commissionAmount).toBeUndefined();

    const rv = await customer.post(`/api/orders/${id}/reviews`, { productId: product.id, rating: 4, text: 'Lovely' });
    expect(rv.status).toBe(201);
    expect((await customer.post(`/api/orders/${id}/reviews`, { productId: product.id, rating: 5 })).status).toBe(409);
  });

  it('refunds when a paid order is cancelled before production', async () => {
    await customer.post('/api/me/cart', { productId: product.id, size: 'L' });
    const { orders } = await payFor(customer, 'refund-key-1');
    const res = await customer.post(`/api/orders/${orders[0].id}/cancel`, { reason: 'Changed my mind' });
    expect(res.status).toBe(200);
    const detail = await customer.get(`/api/orders/${orders[0].id}`);
    expect(detail.body.order.status).toBe('CANCELLED');
    expect(detail.body.order.payment.status).toBe('REFUNDED');
    expect(detail.body.order.refunds[0].status).toBe('PROCESSED');
  });

  it('pauses checkout when a seller is at capacity and suggests alternatives', async () => {
    await seller.put('/api/seller/capacity', { maxActiveOrders: 1, dailyCapacity: 1, avgProductionDays: 7, autoPause: true, manuallyPaused: false });
    await customer.post('/api/me/cart', { productId: product.id, size: 'M' });
    const res = await customer.post('/api/payments/checkout', { addressId: await addressId(customer), idempotencyKey: 'capacity-key-1' });
    expect(res.status).toBe(409);
    expect(res.body.error.details.alternatives.length).toBeGreaterThan(0);
    await seller.put('/api/seller/capacity', { maxActiveOrders: 12, dailyCapacity: 2, avgProductionDays: 10, autoPause: true, manuallyPaused: false });
    const cart = await customer.get('/api/me/cart');
    for (const l of cart.body.lines) await customer.del(`/api/me/cart/${l.id}`);
  });

  it('uses the admin-configured commission rate for new orders', async () => {
    const admin = await login('admin@loome.dev', 'LoomeAdmin1');
    expect((await admin.put('/api/admin/settings', { commissionRatePercent: 15 })).status).toBe(200);
    await customer.post('/api/me/cart', { productId: product.id, size: 'XS' });
    const { orders } = await payFor(customer, 'commission-key-1');
    const detail = await seller.get(`/api/orders/${orders[0].id}`);
    expect(detail.body.order.commissionAmount).toBe(Math.round(detail.body.order.total * 0.15));
    await admin.put('/api/admin/settings', { commissionRatePercent: 10 });
  });
});

describe('messaging access control', () => {
  it('only lets participants read a conversation', async () => {
    const priya = await login('priya@example.com');
    const list = await priya.get('/api/messages');
    const convoId = list.body.conversations[0].id;
    expect((await priya.get(`/api/messages/${convoId}`)).status).toBe(200);
    const neha = await login('aditya@example.com');
    expect((await neha.get(`/api/messages/${convoId}`)).status).toBe(404);
    const otherSeller = await login('rohan.label@example.com');
    expect((await otherSeller.get(`/api/messages/${convoId}`)).status).toBe(404);
  });
});

describe('AI assistant', () => {
  it('answers with grounded, labelled suggestions', async () => {
    const c = await client();
    const res = await c.post('/api/ai/assistant', { message: 'What should I wear to a wedding in Hyderabad?' });
    expect(res.status).toBe(200);
    expect(res.body.provider).toBe('rules');
    expect(res.body.label).toMatch(/Rule-based/);
    expect(res.body.intent.occasion).toBe('wedding');
    expect(res.body.intent.city).toBe('hyderabad');
  });
});
