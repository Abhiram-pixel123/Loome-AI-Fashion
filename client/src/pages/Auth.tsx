import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { CheckCircle2 } from 'lucide-react';
import clsx from 'clsx';
import { api, ApiError } from '../lib/api';
import type { User } from '../types';
import { homeFor, useAuth } from '../auth/AuthContext';
import { useSeo } from '../hooks/useSeo';
import { Input } from '../components/ui/Field';
import { Button } from '../components/ui/Button';
import { Logo } from '../components/Logo';
import { GarmentArt } from '../features/studio/GarmentArt';
import { Spinner } from '../components/ui/States';

function Shell({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto my-auto w-full max-w-sm py-10 animate-fade-up">
          <h1 className="text-4xl">{title}</h1>
          {sub && <p className="mt-2 text-sm text-muted">{sub}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-ink lg:block" aria-hidden>
        <div className="absolute inset-0 grid grid-cols-2 gap-4 p-10 opacity-90">
          <div className="translate-y-12 overflow-hidden rounded-3xl"><GarmentArt garment="saree" color="#6E1F2E" pattern="border" fabric="silk" /></div>
          <div className="overflow-hidden rounded-3xl"><GarmentArt garment="dress" color="#1F5E4A" pattern="floral" /></div>
        </div>
        <p className="absolute bottom-10 left-10 max-w-sm font-display text-3xl text-paper">Where Local Craft Meets Intelligent Fashion.</p>
      </div>
    </div>
  );
}

const DEMO = [['Customer', 'priya@example.com', 'LoomeDemo1'], ['Seller', 'ananya.studio@example.com', 'LoomeDemo1'], ['Admin', 'admin@loome.dev', 'LoomeAdmin1']];

export function Login() {
  useSeo('Sign in');
  const { setUser } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [useBackup, setUseBackup] = useState(false);
  const done = (user: User) => {
    setUser(user);
    const next = sp.get('next');
    nav(next && next.startsWith('/') && !next.startsWith('//') ? next : homeFor(user), { replace: true });
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const r = await api.post<{ user?: User; mfaRequired?: boolean; mfaToken?: string }>('/auth/login', { email, password });
      if (r.mfaRequired && r.mfaToken) { setMfaToken(r.mfaToken); setPassword(''); return; }
      done(r.user!);
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  };
  const submitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const { user } = await api.post<{ user: User }>('/auth/login/mfa', { mfaToken, ...(useBackup ? { backupCode: code } : { code }) });
      done(user);
    } catch (err) {
      const m = (err as Error).message;
      setError(m);
      if (/expired|sign in again/i.test(m)) { setMfaToken(null); setCode(''); }
    } finally { setBusy(false); }
  };
  if (mfaToken) return (
    <Shell title="Enter your code" sub={useBackup ? 'Type one of the backup codes you saved. Each works once.' : 'Open your authenticator app and type the 6-digit code for LOOME.'}>
      <form onSubmit={submitCode} className="space-y-4" noValidate>
        <Input key={String(useBackup)} label={useBackup ? 'Backup code' : '6-digit code'} inputMode={useBackup ? 'text' : 'numeric'} autoComplete="one-time-code" autoFocus value={code} onChange={(e) => setCode(e.target.value)} maxLength={useBackup ? 20 : 7} />
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button className="w-full" size="lg" loading={busy}>Verify and sign in</Button>
        <div className="flex justify-between text-sm">
          <button type="button" className="link text-muted" onClick={() => { setUseBackup(!useBackup); setCode(''); setError(''); }}>{useBackup ? 'Use the app instead' : 'Use a backup code'}</button>
          <button type="button" className="link" onClick={() => { setMfaToken(null); setCode(''); setError(''); }}>Start over</button>
        </div>
      </form>
    </Shell>
  );
  return (
    <Shell title="Welcome back" sub="Sign in to continue to LOOME.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button className="w-full" size="lg" loading={busy}>Sign in</Button>
        <div className="flex justify-between text-sm"><Link to="/forgot-password" className="link text-muted">Forgot password?</Link><Link to="/register" className="link">Create account</Link></div>
      </form>
      {import.meta.env.DEV && (
        <div className="mt-8 rounded-2xl border border-dashed border-line p-4">
          <p className="text-xs font-medium text-muted">Fictional demo accounts (development only)</p>
          <div className="mt-2 flex flex-wrap gap-2">{DEMO.map(([r, e, p]) => <button key={r} type="button" onClick={() => { setEmail(e); setPassword(p); }} className="rounded-full border border-line bg-white px-3 py-1 text-xs hover:border-ink/40">{r}</button>)}</div>
        </div>
      )}
    </Shell>
  );
}

export function Register() {
  useSeo('Join LOOME');
  const { setUser } = useAuth();
  const nav = useNavigate();
  const [sp] = useSearchParams();
  const [role, setRole] = useState<'CUSTOMER' | 'SELLER'>(sp.get('role') === 'seller' ? 'SELLER' : 'CUSTOMER');
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', businessName: '', city: '', state: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [devUrl, setDevUrl] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const body = role === 'SELLER' ? { ...f, role } : { name: f.name, email: f.email, phone: f.phone, password: f.password, role };
      const r = await api.post<{ user: User; devVerificationUrl?: string }>('/auth/register', body);
      setUser(r.user);
      if (r.devVerificationUrl) setDevUrl(r.devVerificationUrl); else nav(homeFor(r.user));
    } catch (err) {
      if (err instanceof ApiError && err.details) setErrors(err.details as Record<string, string>);
      else setErrors({ _: (err as Error).message });
    } finally { setBusy(false); }
  };
  if (devUrl) return (
    <Shell title="Check your email" sub="We sent a verification link to confirm your address.">
      <div className="rounded-2xl border border-dashed border-line p-4 text-sm">
        <p className="text-muted">Development mode: email is logged by the server instead of sent.</p>
        <a href={devUrl} className="link mt-2 inline-block">Open verification link</a>
      </div>
      <Button variant="secondary" className="mt-4" onClick={() => nav(role === 'SELLER' ? '/seller' : '/')}>Continue</Button>
    </Shell>
  );
  return (
    <Shell title="Join LOOME" sub={role === 'SELLER' ? 'Set up your studio. Verification follows registration.' : 'Discover makers and design your own pieces.'}>
      <div className="mb-6 grid grid-cols-2 rounded-full border border-line bg-white p-1 text-sm" role="tablist">
        {(['CUSTOMER', 'SELLER'] as const).map((r) => <button key={r} role="tab" aria-selected={role === r} onClick={() => setRole(r)} className={clsx('rounded-full py-2', role === r ? 'bg-ink text-paper' : 'text-ink-2')}>{r === 'CUSTOMER' ? "I'm shopping" : "I'm a designer / tailor"}</button>)}
      </div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label="Full name" value={f.name} onChange={set('name')} error={errors.name} autoComplete="name" />
        <Input label="Email" type="email" value={f.email} onChange={set('email')} error={errors.email} autoComplete="email" />
        <Input label="Phone (optional)" value={f.phone} onChange={set('phone')} error={errors.phone} inputMode="tel" autoComplete="tel" />
        <Input label="Password" type="password" value={f.password} onChange={set('password')} error={errors.password} autoComplete="new-password" hint="At least 8 characters, with a letter and a number." />
        {role === 'SELLER' && (
          <>
            <Input label="Business name" value={f.businessName} onChange={set('businessName')} error={errors.businessName} />
            <div className="grid grid-cols-2 gap-3"><Input label="City" value={f.city} onChange={set('city')} error={errors.city} /><Input label="State" value={f.state} onChange={set('state')} error={errors.state} /></div>
          </>
        )}
        {errors._ && <p role="alert" className="text-sm text-danger">{errors._}</p>}
        <Button className="w-full" size="lg" loading={busy}>Create account</Button>
        <p className="text-center text-sm text-muted">Already have an account? <Link to="/login" className="link text-ink">Sign in</Link></p>
      </form>
    </Shell>
  );
}

export function VerifyEmail() {
  const [sp] = useSearchParams();
  const { refetch } = useAuth();
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const token = sp.get('token');
    if (!token) { setState('error'); setMsg('Missing verification token.'); return; }
    api.post('/auth/verify-email', { token }).then(() => { setState('ok'); refetch(); }).catch((e) => { setState('error'); setMsg(e.message); });
  }, [sp, refetch]);
  return (
    <Shell title={state === 'ok' ? 'Email verified' : state === 'error' ? 'Link problem' : 'Verifying…'}>
      {state === 'loading' && <Spinner />}
      {state === 'ok' && <div className="space-y-4"><p className="flex items-center gap-2 text-sm text-sage"><CheckCircle2 className="h-5 w-5" />Your email is confirmed.</p><Link to="/" className="link">Continue to LOOME</Link></div>}
      {state === 'error' && <p className="text-sm text-danger">{msg}</p>}
    </Shell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Shell title="Reset your password" sub="We'll email you a link to choose a new password.">
      {done !== null ? (
        <div className="space-y-3 text-sm"><p>If an account exists for that email, a reset link is on its way.</p>{done && <a href={done} className="link">Development: open reset link</a>}</div>
      ) : (
        <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const r = await api.post<{ devResetUrl?: string }>('/auth/forgot-password', { email }).catch(() => ({} as { devResetUrl?: string })); setDone(r.devResetUrl ?? ''); setBusy(false); }}>
          <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button className="w-full" loading={busy}>Send reset link</Button>
        </form>
      )}
    </Shell>
  );
}

export function ResetPassword() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  return (
    <Shell title="Choose a new password">
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); try { await api.post('/auth/reset-password', { token: sp.get('token'), password }); nav('/login'); } catch (err) { setError((err as ApiError).details?.password ?? (err as Error).message); } }}>
        <Input label="New password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} error={error} autoComplete="new-password" />
        <Button className="w-full">Update password</Button>
      </form>
    </Shell>
  );
}
