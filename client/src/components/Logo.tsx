import { Link } from 'react-router';
export function Logo({ to = '/', light = false }: { to?: string; light?: boolean }) {
  return (
    <Link to={to} className={`font-display text-[22px] font-medium tracking-[0.28em] ${light ? 'text-paper' : 'text-ink'}`} aria-label="LOOME home">
      LOOME
    </Link>
  );
}
