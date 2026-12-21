import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router';
import clsx from 'clsx';
import { Loader2 } from 'lucide-react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'accent' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const base = 'inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] whitespace-nowrap';
const variants: Record<Variant, string> = {
  primary: 'bg-ink text-paper hover:bg-ink-2 shadow-soft',
  accent: 'bg-oxblood text-white hover:bg-oxblood-2 shadow-soft',
  secondary: 'border border-ink/15 bg-white/80 text-ink hover:border-ink/40 hover:bg-white',
  ghost: 'text-ink-2 hover:bg-ink/5 hover:text-ink',
  danger: 'bg-danger text-white hover:bg-danger/90',
};
const sizes: Record<Size, string> = { sm: 'h-8 px-3.5 text-xs', md: 'h-10 px-5 text-sm', lg: 'h-12 px-7 text-[15px]' };

export const btn = (variant: Variant = 'primary', size: Size = 'md', className?: string) => clsx(base, variants[variant], sizes[size], className);

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: Variant; size?: Size; loading?: boolean }

export const Button = forwardRef<HTMLButtonElement, Props>(({ variant = 'primary', size = 'md', loading, className, children, disabled, ...rest }, ref) => (
  <button ref={ref} className={btn(variant, size, className)} disabled={disabled || loading} {...rest}>
    {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
    {children}
  </button>
));

export function ButtonLink({ variant = 'primary', size = 'md', className, ...rest }: LinkProps & { variant?: Variant; size?: Size }) {
  return <Link className={btn(variant, size, className)} {...rest} />;
}
