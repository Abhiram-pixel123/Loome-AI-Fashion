import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { app, client, login } from './helpers.js';
import { prisma } from '../src/lib/prisma.js';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 1)]);
let server: Server;
let base = '';

beforeAll(async () => {
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.closeAllConnections(); server.close(); });

async function token(email: string) {
  const c = await client();
  const r = await c.post('/api/auth/login', { email, password: 'LoomeDemo1' }).set('x-client', 'api');
  return r.body.accessToken as string;
}

/** Opens the live stream and resolves with the first event of the given type. */
async function waitFor(tok: string, type: string, ms = 5000) {
  const ctrl = new AbortController();
  const res = await fetch(`${base}/api/events`, { headers: { authorization: `Bearer ${tok}` }, signal: ctrl.signal });
  expect(res.status).toBe(200);
  expect(res.headers.get('content-type')).toContain('text/event-stream');
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = '';
  // Wait for "ready" so the subscription exists before the caller acts.
  while (!buf.includes('event: ready')) buf += dec.decode((await reader.read()).value);
  const got = (async () => {
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      for (;;) {
        const m = buf.match(new RegExp(`event: ${type}\\ndata: (.+)\\n`));
        if (m) return JSON.parse(m[1]);
        const { value, done } = await reader.read();
        if (done) throw new Error('stream closed');
        buf += dec.decode(value);
      }
    } finally { clearTimeout(timer); ctrl.abort(); }
  })();
  return got;
}

describe('live updates and chat photos', () => {
  it('refuses the stream without a session', async () => {
    expect((await fetch(`${base}/api/events`)).status).toBe(401);
  });

  it('pushes new messages and notifications to the other person, and shares the photo only with them', async () => {
    const seller = await prisma.sellerProfile.findFirstOrThrow({ where: { user: { email: 'ananya.studio@example.com' } } });
    const customer = await login('priya@example.com');
    const start = await customer.post('/api/messages', { sellerId: seller.id, body: 'Hello, is this available in blue?' });
    expect(start.status).toBe(201);
    const convoId = start.body.conversationId as string;

    const sellerTok = await token('ananya.studio@example.com');
    const msgEvent = waitFor(sellerTok, 'message');
    const noteEvent = waitFor(sellerTok, 'notification');
    await new Promise((r) => setTimeout(r, 100));

    const up = await customer.upload('/api/uploads?purpose=CHAT', PNG, 'swatch.png');
    expect(up.status).toBe(201);
    expect(up.body.visibility).toBe('PRIVATE');
    const sent = await customer.post(`/api/messages/${convoId}`, { attachmentFileId: up.body.id });
    expect(sent.status).toBe(201);
    expect(sent.body.message.attachment.url).toBe(`/api/uploads/${up.body.id}`);

    expect(await msgEvent).toMatchObject({ type: 'message', conversationId: convoId, messageId: sent.body.message.id });
    expect(await noteEvent).toMatchObject({ type: 'notification', title: 'New message' });

    // The seller in the conversation can open the photo; another seller and another customer cannot.
    const sellerC = await login('ananya.studio@example.com');
    expect((await sellerC.get(up.body.url)).status).toBe(200);
    const thread = await sellerC.get(`/api/messages/${convoId}`);
    expect(thread.body.messages.at(-1).attachment.id).toBe(up.body.id);

    const stranger = await client();
    await stranger.post('/api/auth/register', { name: 'Stranger', email: 'stranger.live@example.com', password: 'Password123' });
    expect((await stranger.get(up.body.url)).status).toBe(404);

    // A file can be attached once, only by its owner.
    expect((await customer.post(`/api/messages/${convoId}`, { attachmentFileId: up.body.id })).status).toBe(400);
    const sUp = await sellerC.upload('/api/uploads?purpose=CHAT', PNG, 'mine.png');
    expect((await customer.post(`/api/messages/${convoId}`, { attachmentFileId: sUp.body.id })).status).toBe(400);
    expect((await customer.post(`/api/messages/${convoId}`, {})).status).toBe(400);
  });
});
