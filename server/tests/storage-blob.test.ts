/**
 * The Vercel Blob driver, with the Blob SDK replaced by an in-memory fake
 * (no network). Checks that uploads land in the private store, that /files
 * only serves public/ keys, and that private KYC files stay behind auth.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';

const store = new Map<string, { buf: Buffer; contentType: string; access: string }>();
vi.mock('@vercel/blob', () => ({
  put: vi.fn(async (key: string, buf: Buffer, o: { access: string; contentType: string }) => {
    store.set(key, { buf, contentType: o.contentType, access: o.access });
    return { url: `https://fake.private.blob.vercel-storage.com/${key}`, pathname: key };
  }),
  get: vi.fn(async (key: string) => {
    const o = store.get(key);
    if (!o) return null;
    return { statusCode: 200, stream: new Response(o.buf).body, blob: { contentType: o.contentType } };
  }),
}));

let h: typeof import('./helpers.js');
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 1)]);
const PDF = Buffer.from('%PDF-1.4\n% test document\n%%EOF\n');

beforeAll(async () => {
  process.env.STORAGE_DRIVER = 'vercel-blob';
  h = await import('./helpers.js');
});

describe('Vercel Blob storage driver', () => {
  it('stores public images privately in the store and serves them via /files', async () => {
    const seller = await h.login('ananya.studio@example.com');
    const up = await seller.upload('/api/uploads?purpose=PRODUCT_IMAGE', PNG, 'look.png');
    expect(up.status).toBe(201);
    expect(up.body.url).toMatch(/^\/files\/product_image\/.+\.png$/);
    const key = 'public/' + up.body.url.replace('/files/', '');
    expect(store.get(key)?.access).toBe('private');

    const anon = await h.client();
    const file = await anon.get(up.body.url);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toContain('image/png');
  });

  it('never serves private keys through /files and rejects path tricks', async () => {
    store.set('private/kyc/secret.pdf', { buf: PDF, contentType: 'application/pdf', access: 'private' });
    const anon = await h.client();
    expect((await anon.get('/files/../private/kyc/secret.pdf')).status).toBe(404);
    expect((await anon.get('/files/%2e%2e/private/kyc/secret.pdf')).status).toBe(404);
    expect((await anon.get('/files/kyc/secret.pdf')).status).toBe(404);
  });

  it('streams private KYC uploads only to the owner', async () => {
    const seller = await h.login('ananya.studio@example.com');
    const up = await seller.upload('/api/uploads?purpose=KYC', PDF, 'kyc.pdf');
    expect(up.status).toBe(201);
    expect(up.body.url).toMatch(/^\/api\/uploads\//);
    expect((await seller.get(up.body.url)).status).toBe(200);
    const other = await h.login('priya@example.com');
    expect((await other.get(up.body.url)).status).toBe(404);
  });
});
