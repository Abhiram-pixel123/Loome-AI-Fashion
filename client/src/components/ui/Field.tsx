import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import clsx from 'clsx';

interface Wrap { label?: string; error?: string; hint?: ReactNode; className?: string }

function Shell({ id, label, error, hint, className, children }: Wrap & { id: string; children: ReactNode }) {
  return (
    <div className={clsx('space-y-1.5', className)}>
      {label && <label htmlFor={id} className="block text-[13px] font-medium text-ink-2">{label}</label>}
      {children}
      {error ? <p id={`${id}-err`} role="alert" className="text-xs text-danger">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function Input({ label, error, hint, className, ...rest }: Wrap & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <input id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} className={clsx('input', error && 'border-danger')} {...rest} />
    </Shell>
  );
}

export function Select({ label, error, hint, className, children, ...rest }: Wrap & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <select id={id} aria-invalid={!!error} className={clsx('input appearance-none bg-[url("data:image/svg+xml;utf8,<svg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%23857C71%27 stroke-width=%272%27><path d=%27m6 9 6 6 6-6%27/></svg>")] bg-[right_0.9rem_center] bg-no-repeat pr-9', error && 'border-danger')} {...rest}>
        {children}
      </select>
    </Shell>
  );
}

export function Textarea({ label, error, hint, className, ...rest }: Wrap & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Shell id={id} label={label} error={error} hint={hint} className={className}>
      <textarea id={id} aria-invalid={!!error} className={clsx('input min-h-24 resize-y', error && 'border-danger')} {...rest} />
    </Shell>
  );
}

export function Checkbox({ label, className, ...rest }: { label: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <label htmlFor={id} className={clsx('flex cursor-pointer items-center gap-2.5 text-sm text-ink-2', className)}>
      <input id={id} type="checkbox" className="h-4 w-4 rounded border-line accent-ink" {...rest} />
      {label}
    </label>
  );
}
