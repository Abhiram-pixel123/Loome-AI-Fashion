import { useQueryClient } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { Logo } from '../../components/Logo';
import { Button } from '../../components/ui/Button';
import { TwoStepSettings } from './TwoStepSettings';

/** Shown instead of a dashboard when the account's role must use two-step sign-in and has not set it up. */
export function MfaSetupGate() {
  const { logout } = useAuth();
  const qc = useQueryClient();
  return (
    <div className="min-h-screen px-6 py-8 sm:px-12">
      <Logo />
      <div className="mx-auto mt-10 max-w-lg space-y-6 animate-fade-up">
        <div className="flex gap-3 rounded-2xl border border-gold/40 bg-gold/5 p-4">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-gold" aria-hidden />
          <div>
            <h1 className="text-2xl">Turn on two-step sign-in</h1>
            <p className="mt-1 text-sm text-muted">Your account can change payouts, approve sellers and see private documents, so it needs a second step at sign-in. It takes about a minute.</p>
          </div>
        </div>
        <TwoStepSettings onEnabled={() => qc.invalidateQueries({ queryKey: ['me'] })} />
        <Button variant="ghost" size="sm" onClick={logout}>Sign out</Button>
      </div>
    </div>
  );
}
