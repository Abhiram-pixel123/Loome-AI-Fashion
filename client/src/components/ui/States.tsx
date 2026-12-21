import type { ReactNode } from 'react';
import { AlertCircle, Loader2, PackageOpen } from 'lucide-react';
import { Button } from './Button';

export const Spinner = ({ className = 'h-5 w-5' }: { className?: string }) => <Loader2 className={`${className} animate-spin text-muted`} aria-label="Loading" />;

export function PageLoader() {
  return <div className="flex min-h-[40vh] items-center justify-center" role="status"><Spinner className="h-7 w-7" /></div>;
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-paper-2 ${className}`} />;
}

export function EmptyState({ title, body, action, icon }: { title: string; body?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line px-6 py-14 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-paper-2 text-muted">{icon ?? <PackageOpen className="h-5 w-5" />}</div>
      <h3 className="text-lg">{title}</h3>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const msg = error instanceof Error ? error.message : 'Something went wrong.';
  return (
    <div role="alert" className="flex flex-col items-center justify-center rounded-2xl border border-danger/20 bg-danger/5 px-6 py-10 text-center">
      <AlertCircle className="mb-3 h-6 w-6 text-danger" />
      <p className="text-sm text-ink-2">{msg}</p>
      {retry && <Button variant="secondary" size="sm" className="mt-4" onClick={retry}>Try again</Button>}
    </div>
  );
}
