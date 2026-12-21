import { describe, it, expect } from 'vitest';
import { client, login } from './helpers.js';

const PDF = Buffer.from('%PDF-1.4\n%test\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);

describe('seller onboarding and verification', () => {
  it('takes a new seller from registration to verified with public products', async () => {
    const s = await client();
    const reg = await s.post('/api/auth/register', { name: 'Test Seller', email: 'newseller@example.com', password: 'Password123', role: 'SELLER', businessName: 'Test Threads', city: 'Pune', state: 'Maharashtra' });
    expect(reg.status).toBe(201);
    expect(reg.body.user.sellerProfile.status).toBe('DRAFT');

    const cats = (await s.get('/api/categories')).body.categories;
    const created = await s.post('/api/seller/products', {
      title: 'Test Linen Kurta', description: 'A simple linen kurta used for automated testing only.', categoryId: cats[1].id,
      basePrice: 1999, sizes: ['S', 'M'], productionDays: 5, status: 'ACTIVE', isCustomizable: true,
      options: [{ type: 'COLOR', label: 'Indigo', value: '#2C3E73', priceDelta: 0 }],
    });
    expect(created.status).toBe(201);
    const anon = await client();
    expect((await anon.get(`/api/products/${created.body.product.slug}`)).status).toBe(404);

    // Cannot submit before profile/portfolio
    const early = await s.post('/api/seller/verification', { kycDocType: 'PAN', kycDocNumber: 'ABCDE1234F', kycFileId: '00000000-0000-4000-8000-000000000000', bankAccountName: 'Test', bankAccountNumber: '123456789012', bankIfsc: 'HDFC0001234' });
    expect(early.status).toBe(400);

    // Upload validation: an executable renamed .pdf is refused
    expect((await s.upload('/api/uploads?purpose=KYC', Buffer.from('MZ fake exe content here'), 'kyc.pdf')).status).toBe(400);
    const kyc = await s.upload('/api/uploads?purpose=KYC', PDF, 'kyc.pdf');
    expect(kyc.status).toBe(201);
    expect(kyc.body.visibility).toBe('PRIVATE');
    expect(kyc.body.url).toMatch(/^\/api\/uploads\//);
    // KYC not readable by others
    const other = await login('priya@example.com');
    expect((await other.get(kyc.body.url)).status).toBe(404);
    expect((await s.get(kyc.body.url)).status).toBe(200);

    const img = await s.upload('/api/uploads?purpose=PORTFOLIO', PNG, 'look.png');
    expect(img.status).toBe(201);
    await s.post('/api/seller/portfolio', { title: 'Look one', imageUrl: img.body.url });
    await s.put('/api/seller/profile', { businessName: 'Test Threads', sellerType: 'TAILOR', bio: 'Testing tailor', specializations: ['linen'], services: ['Kurtas'], city: 'Pune', state: 'Maharashtra', experienceYears: 3, startingPrice: 999 });

    const submit = await s.post('/api/seller/verification', { kycDocType: 'PAN', kycDocNumber: 'ABCDE1234F', kycFileId: kyc.body.id, bankAccountName: 'Test Threads', bankAccountNumber: '123456789012', bankIfsc: 'hdfc0001234' });
    expect(submit.status).toBe(201);
    const me = await s.get('/api/seller/me');
    expect(me.body.seller.status).toBe('PENDING_REVIEW');
    expect(me.body.verification.kycDocLast4).toBe('234F');
    expect(JSON.stringify(me.body)).not.toContain('123456789012'); // full account number never stored

    const admin = await login('admin@loome.dev', 'LoomeAdmin1');
    const queue = await admin.get('/api/admin/verification');
    const app = queue.body.items.find((v: { seller: { businessName: string } }) => v.seller.businessName === 'Test Threads');
    expect((await admin.get(`/api/admin/verification/${app.id}`)).status).toBe(200);
    expect((await admin.get(kyc.body.url)).status).toBe(200);
    expect((await admin.post(`/api/admin/verification/${app.id}/decision`, { decision: 'APPROVE', kycOk: false, portfolioOk: true })).status).toBe(400);
    expect((await admin.post(`/api/admin/verification/${app.id}/decision`, { decision: 'APPROVE', kycOk: true, portfolioOk: true })).status).toBe(200);

    const pub = await anon.get(`/api/products/${created.body.product.slug}`);
    expect(pub.status).toBe(200);
    expect(pub.body.product.seller.isVerified).toBe(true);

    const logs = await admin.get('/api/admin/audit-logs?action=SELLER_APPROVED');
    expect(logs.body.total).toBeGreaterThan(0);
  });

  it('lets admins remove listings from the marketplace', async () => {
    const admin = await login('admin@loome.dev', 'LoomeAdmin1');
    const anon = await client();
    const p = (await anon.get('/api/products?q=Palazzo')).body.items[0];
    expect((await admin.post(`/api/admin/products/${p.id}/remove`, { reason: 'Test moderation' })).status).toBe(200);
    expect((await anon.get(`/api/products/${p.slug}`)).status).toBe(404);
    await admin.post(`/api/admin/products/${p.id}/restore`);
  });
});
