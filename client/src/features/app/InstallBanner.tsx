import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { X } from 'lucide-react';
import { useInstall } from './useInstall';
import { isAndroid, isIOS } from './platform';

const KEY = 'loome.installBanner.dismissed';

/** Small prompt on phones (browser only) to install LOOME as an app. */
export function InstallBanner() {
  const { installed, canPrompt, install } = useInstall();
  const [hidden, setHidden] = useState(() => localStorage.getItem(KEY) === '1');
  const { pathname } = useLocation();
  if (installed || hidden || pathname === '/app' || !(isIOS() || isAndroid())) return null;
  const dismiss = () => { localStorage.setItem(KEY, '1'); setHidden(true); };
  return (
    <div className="fixed inset-x-3 bottom-[calc(4.25rem+var(--tabbar-h))] z-40 flex items-center gap-3 rounded-2xl border border-line bg-paper p-3 shadow-lift md:hidden" role="region" aria-label="Install LOOME">
      <img src="/icons/icon-192.png" alt="" className="h-10 w-10 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">Use LOOME as an app</p>
        <p className="text-xs text-muted">Full screen, from your home screen</p>
      </div>
      {canPrompt
        ? <button onClick={async () => { if (await install()) dismiss(); }} className="rounded-full bg-ink px-3.5 py-2 text-xs font-medium text-paper">Install</button>
        : <Link to="/app" onClick={dismiss} className="rounded-full bg-ink px-3.5 py-2 text-xs font-medium text-paper">How</Link>}
      <button onClick={dismiss} className="rounded-full p-1 text-muted" aria-label="Dismiss"><X className="h-4 w-4" /></button>
    </div>
  );
}
