import { afterAll, describe, expect, it } from 'vitest';
import { client, login } from './helpers.js';
import { prisma } from '../src/lib/prisma.js';
import { mfaRequiredRoles } from '../src/config/env.js';
import { base32Decode, base32Encode, currentStep, decryptSecret, encryptSecret, totpAt, verifyTotp } from '../src/services/mfa.js';

const EMAIL = 'mfa.tester@example.com';
const PASSWORD = 'Password123';

afterAll(async () => {
  mfaRequiredRoles.length = 0;
  await prisma.user.updateMany({
    where: { email: 'admin@loome.dev' },
    data: { mfaEnabled: false, mfaEnabledAt: null, mfaSecretEnc: null, mfaPendingSecretEnc: null, mfaLastStep: null, mfaBackupCodes: [] },
  });
});

describe('TOTP helpers', () => {
  it('matches the RFC 6238 SHA-1 test vector', () => {
    const secret = base32Encode(Buffer.from('12345678901234567890'));
    expect(base32Decode(secret).toString()).toBe('12345678901234567890');
    // RFC 6238 appendix B: T = 59s -> 94287082 (8 digits); the last 6 digits are 287082.
    expect(totpAt(secret, 1)).toBe('287082');
    expect(verifyTotp(secret, '287082', 59_000)).toBe(1);
    expect(verifyTotp(secret, '000000', 59_000)).toBeNull();
  });

  it('encrypts secrets at rest', () => {
    const blob = encryptSecret('JBSWY3DPEHPK3PXP');
    expect(blob).not.toContain('JBSWY3DPEHPK3PXP');
    expect(decryptSecret(blob)).toBe('JBSWY3DPEHPK3PXP');
  });
});

describe('two-step sign-in', () => {
  let secret = '';
  let backupCodes: string[] = [];

  it('sets up, enables and returns backup codes once', async () => {
    const c = await client();
    expect((await c.post('/api/auth/register', { name: 'MFA Tester', email: EMAIL, password: PASSWORD })).status).toBe(201);
    expect((await c.post('/api/auth/mfa/setup', { password: 'wrong' })).status).toBe(400);
    const setup = await c.post('/api/auth/mfa/setup', { password: PASSWORD });
    expect(setup.status).toBe(200);
    expect(setup.body.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    secret = setup.body.secret.replace(/\s/g, '');
    const stored = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
    expect(stored.mfaPendingSecretEnc).not.toContain(secret);

    expect((await c.post('/api/auth/mfa/enable', { code: '000000' })).status).toBe(400);
    const en = await c.post('/api/auth/mfa/enable', { code: totpAt(secret, currentStep()) });
    expect(en.status).toBe(200);
    backupCodes = en.body.backupCodes;
    expect(backupCodes).toHaveLength(10);
    const after = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
    expect(after.mfaBackupCodes).not.toContain(backupCodes[0]); // only hashes are stored
    expect((await c.get('/api/auth/mfa')).body).toMatchObject({ enabled: true, backupCodesLeft: 10 });
  });

  it('asks for a code after the password and gives no session until then', async () => {
    const c = await client();
    const first = await c.post('/api/auth/login', { email: EMAIL, password: PASSWORD });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ mfaRequired: true });
    expect(first.body.user).toBeUndefined();
    expect((await c.get('/api/auth/me')).status).toBe(401);

    expect((await c.post('/api/auth/login/mfa', { mfaToken: first.body.mfaToken, code: '000000' })).status).toBe(401);
    // A code from the step already used to enable is refused (replay protection).
    expect((await c.post('/api/auth/login/mfa', { mfaToken: first.body.mfaToken, code: totpAt(secret, currentStep()) })).status).toBe(401);
    const ok = await c.post('/api/auth/login/mfa', { mfaToken: first.body.mfaToken, code: totpAt(secret, currentStep() + 1) });
    expect(ok.status).toBe(200);
    expect(ok.body.user.email).toBe(EMAIL);
    expect((await c.get('/api/auth/me')).status).toBe(200);
  });

  it('accepts each backup code once', async () => {
    const tryCode = async (code: string) => {
      const c = await client();
      const first = await c.post('/api/auth/login', { email: EMAIL, password: PASSWORD });
      return c.post('/api/auth/login/mfa', { mfaToken: first.body.mfaToken, backupCode: code });
    };
    expect((await tryCode(backupCodes[0])).status).toBe(200);
    expect((await tryCode(backupCodes[0])).status).toBe(401);
    const u = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
    expect(u.mfaBackupCodes).toHaveLength(9);
    await prisma.user.update({ where: { email: EMAIL }, data: { failedLoginCount: 0 } });
  });

  it('rejects a forged or expired challenge token', async () => {
    const c = await client();
    expect((await c.post('/api/auth/login/mfa', { mfaToken: 'not-a-real-token', code: '123456' })).status).toBe(401);
  });

  it('turns off only with password and a second factor', async () => {
    const c = await client();
    const first = await c.post('/api/auth/login', { email: EMAIL, password: PASSWORD });
    await c.post('/api/auth/login/mfa', { mfaToken: first.body.mfaToken, backupCode: backupCodes[1] });
    expect((await c.post('/api/auth/mfa/disable', { password: PASSWORD, code: '000000' })).status).toBe(400);
    expect((await c.post('/api/auth/mfa/disable', { password: PASSWORD, backupCode: backupCodes[2] })).status).toBe(200);
    const again = await c.post('/api/auth/login', { email: EMAIL, password: PASSWORD });
    expect(again.body.user.email).toBe(EMAIL);
  });

  it('makes admins set it up before using admin pages, and keeps it on', async () => {
    mfaRequiredRoles.push('ADMIN');
    const c = await login('admin@loome.dev', 'LoomeAdmin1');
    expect((await c.get('/api/auth/me')).body.user.mfaSetupRequired).toBe(true);
    const blocked = await c.get('/api/admin/overview');
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('MFA_SETUP_REQUIRED');

    const setup = await c.post('/api/auth/mfa/setup', { password: 'LoomeAdmin1' });
    const s = setup.body.secret.replace(/\s/g, '');
    const en = await c.post('/api/auth/mfa/enable', { code: totpAt(s, currentStep()) });
    expect(en.status).toBe(200);
    // loadUser re-reads the user each request, so access opens immediately.
    expect((await c.get('/api/admin/overview')).status).toBe(200);
    const off = await c.post('/api/auth/mfa/disable', { password: 'LoomeAdmin1', backupCode: en.body.backupCodes[0] });
    expect(off.status).toBe(403);
  });
});
