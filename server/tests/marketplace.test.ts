import { describe, it, expect } from 'vitest';
import { client } from './helpers.js';

describe('catalog browsing', () => {
  it('lists, filters and sorts products', async () => {
    const c = await client();
    const all = await c.get('/api/products?pageSize=48');
    expect(all.status).toBe(200);
    expect(all.body.total).toBeGreaterThanOrEqual(20);

    const sarees = await c.get('/api/products?category=sarees');
    expect(sarees.body.items.every((p: { category: { slug: string } }) => p.category.slug === 'sarees')).toBe(true);

    const cheap = await c.get('/api/products?maxPrice=2000&sort=price_asc');
    const prices = cheap.body.items.map((p: { basePrice: number }) => p.basePrice);
    expect(prices.every((p: number) => p <= 200000)).toBe(true);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);

    const hyd = await c.get('/api/products?city=Hyderabad&customizable=true');
    expect(hyd.body.items.every((p: { seller: { city: string }; isCustomizable: boolean }) => p.seller.city === 'Hyderabad' && p.isCustomizable)).toBe(true);
  });

  it('searches across title, tags and seller', async () => {
    const c = await client();
    const res = await c.get('/api/products?q=chikankari');
    expect(res.body.items.length).toBeGreaterThan(0);
  });

  it('returns product detail with a capacity-aware delivery estimate', async () => {
    const c = await client();
    const list = await c.get('/api/products?q=ikat');
    const res = await c.get(`/api/products/${list.body.items[0].slug}`);
    expect(res.status).toBe(200);
    expect(res.body.estimate.totalDays).toBeGreaterThan(res.body.product.productionDays);
    expect(res.body.product.seller).not.toHaveProperty('userId');
  });

  it('hides unapproved sellers', async () => {
    const c = await client();
    const res = await c.get('/api/designers/kanchi-loom-studio');
    expect(res.status).toBe(404);
  });

  it('validates query parameters', async () => {
    const c = await client();
    expect((await c.get('/api/products?sort=evil')).status).toBe(400);
  });
});
