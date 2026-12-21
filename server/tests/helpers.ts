import request from 'supertest';
import { createApp } from '../src/app.js';

export const app = createApp();

/** A cookie-keeping client that handles the CSRF double-submit token. */
export async function client() {
  const agent = request.agent(app);
  const res = await agent.get('/api/categories');
  const raw = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  const csrf = raw.map((c) => c.match(/loome_csrf=([^;]+)/)?.[1]).find(Boolean) ?? '';
  const withCsrf = <T extends request.Test>(t: T) => t.set('x-csrf-token', csrf);
  return {
    agent,
    get: (url: string) => agent.get(url),
    post: (url: string, body?: object) => withCsrf(agent.post(url)).send(body ?? {}),
    put: (url: string, body?: object) => withCsrf(agent.put(url)).send(body ?? {}),
    patch: (url: string, body?: object) => withCsrf(agent.patch(url)).send(body ?? {}),
    del: (url: string) => withCsrf(agent.delete(url)),
    upload: (url: string, buf: Buffer, name: string) => withCsrf(agent.post(url)).attach('file', buf, name),
  };
}

export async function login(email: string, password = 'LoomeDemo1') {
  const c = await client();
  const res = await c.post('/api/auth/login', { email, password });
  if (res.status !== 200) throw new Error(`login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return c;
}
