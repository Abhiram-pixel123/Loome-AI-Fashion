import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Download, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { date } from '../../lib/format';
import { Button, btn } from '../../components/ui/Button';
import { Input } from '../../components/ui/Field';
import { Badge } from '../../components/ui/Misc';
import { useToast } from '../../components/ui/Toast';

interface MfaStatus { enabled: boolean; enabledAt: string | null; backupCodesLeft: number; required: boolean }
interface Setup { secret: string; otpauthUrl: string; qrDataUrl: string }

const msg = (err: unknown) => (err instanceof ApiError && err.details ? Object.values(err.details as Record<string, string>)[0] : (err as Error).message);

/** Backup codes are shown exactly once; the server keeps only their hashes. */
export function BackupCodes({ codes, onDone }: { codes: string[]; onDone?: () => void }) {
  const toast = useToast();
  const text = `LOOME backup codes (each works once)\n\n${codes.join('\n')}\n`;
  return (
    <div className="rounded-2xl border border-gold/40 bg-gold/5 p-4">
      <p className="text-sm font-medium">Save your backup codes now</p>
      <p className="mt-1 text-xs text-muted">Each code signs you in once if you lose your phone. They will not be shown again.</p>
      <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm" aria-label="Backup codes">{codes.map((c) => <li key={c} className="rounded-lg bg-white px-2 py-1 text-center">{c}</li>)}</ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={async () => { await navigator.clipboard?.writeText(text); toast.success('Copied'); }}><Copy className="size-4" /> Copy</Button>
        <a className={btn("secondary", "sm")} download="loome-backup-codes.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}><Download className="size-4" /> Download</a>
        {onDone && <Button type="button" size="sm" onClick={onDone}>I saved them</Button>}
      </div>
    </div>
  );
}

export function TwoStepSettings({ onEnabled }: { onEnabled?: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const status = useQuery({ queryKey: ['mfa'], queryFn: () => api.get<MfaStatus>('/auth/mfa') });
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [useBackup, setUseBackup] = useState(false);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [mode, setMode] = useState<'idle' | 'disable' | 'regen'>('idle');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError('');
    try { await fn(); } catch (err) { setError(msg(err)); } finally { setBusy(false); }
  };
  const refresh = async () => { await qc.invalidateQueries({ queryKey: ['mfa'] }); await qc.invalidateQueries({ queryKey: ['me'] }); };
  const reset = () => { setPassword(''); setCode(''); setMode('idle'); setUseBackup(false); };

  if (status.isLoading || !status.data) return <p className="text-sm text-muted">Loading…</p>;
  const s = status.data;

  return (
    <section aria-labelledby="mfa-h" className="space-y-3">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-5 text-sage" aria-hidden />
        <h2 id="mfa-h" className="text-xl">Two-step sign-in</h2>
        {s.enabled ? <Badge tone="green">On</Badge> : <Badge tone={s.required ? 'amber' : 'neutral'}>{s.required ? 'Required' : 'Off'}</Badge>}
      </div>
      <p className="text-sm text-muted">After your password, LOOME asks for a 6-digit code from an authenticator app on your phone (for example Google Authenticator, Microsoft Authenticator or 1Password).</p>

      {codes && <BackupCodes codes={codes} onDone={() => { setCodes(null); if (onEnabled) onEnabled(); else qc.invalidateQueries({ queryKey: ['me'] }); }} />}

      {!s.enabled && !setup && (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(async () => { setSetup(await api.post<Setup>('/auth/mfa/setup', { password })); setPassword(''); }); }}>
          <Input label="Confirm your password to start" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <Button loading={busy} disabled={!password}>Set up two-step sign-in</Button>
        </form>
      )}

      {!s.enabled && setup && (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(async () => {
          const r = await api.post<{ backupCodes: string[] }>('/auth/mfa/enable', { code });
          setSetup(null); setCode(''); setCodes(r.backupCodes); toast.success('Two-step sign-in is on'); await qc.invalidateQueries({ queryKey: ['mfa'] });
        }); }}>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Open your authenticator app and scan this code.</li>
            <li>Type the 6-digit code it shows.</li>
          </ol>
          <img src={setup.qrDataUrl} alt="QR code to add LOOME to your authenticator app" className="size-44 rounded-xl border border-line bg-white p-2" />
          <p className="text-xs text-muted">Can't scan? Enter this key: <span className="select-all font-mono text-ink">{setup.secret}</span></p>
          <a href={setup.otpauthUrl} className="link text-xs sm:hidden">Open in an authenticator app on this phone</a>
          <Input label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} />
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex gap-2"><Button loading={busy} disabled={code.replace(/\s/g, '').length !== 6}>Turn on</Button><Button type="button" variant="ghost" onClick={() => { setSetup(null); setCode(''); setError(''); }}>Cancel</Button></div>
        </form>
      )}

      {s.enabled && !codes && (
        <div className="space-y-3">
          <p className="text-sm">On since {s.enabledAt ? date(s.enabledAt) : '—'}. Backup codes left: <strong>{s.backupCodesLeft}</strong>{s.backupCodesLeft <= 3 && <span className="text-danger"> (make new ones soon)</span>}</p>
          {mode === 'idle' && (
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setMode('regen')}>New backup codes</Button>
              {s.required ? <p className="text-xs text-muted">Required for your account, so it can't be turned off.</p> : <Button size="sm" variant="ghost" onClick={() => setMode('disable')}>Turn off</Button>}
            </div>
          )}
          {mode === 'regen' && (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(async () => {
              const r = await api.post<{ backupCodes: string[] }>('/auth/mfa/backup-codes', { code }); reset(); setCodes(r.backupCodes); await refresh();
            }); }}>
              <p className="text-xs text-muted">Your old backup codes stop working.</p>
              <Input label="Code from your app" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} />
              {error && <p role="alert" className="text-sm text-danger">{error}</p>}
              <div className="flex gap-2"><Button size="sm" loading={busy}>Make new codes</Button><Button size="sm" type="button" variant="ghost" onClick={reset}>Cancel</Button></div>
            </form>
          )}
          {mode === 'disable' && (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(async () => {
              await api.post('/auth/mfa/disable', { password, ...(useBackup ? { backupCode: code } : { code }) }); reset(); toast.success('Two-step sign-in is off'); await refresh();
            }); }}>
              <Input label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <Input label={useBackup ? 'Backup code' : 'Code from your app'} inputMode={useBackup ? 'text' : 'numeric'} autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
              <button type="button" className="link text-xs" onClick={() => { setUseBackup(!useBackup); setCode(''); }}>{useBackup ? 'Use the app code instead' : 'Use a backup code instead'}</button>
              {error && <p role="alert" className="text-sm text-danger">{error}</p>}
              <div className="flex gap-2"><Button size="sm" variant="danger" loading={busy}>Turn off</Button><Button size="sm" type="button" variant="ghost" onClick={reset}>Cancel</Button></div>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
