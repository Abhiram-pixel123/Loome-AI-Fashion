import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Menu, X, LogOut, ExternalLink, type LucideIcon } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../auth/AuthContext';
import { Logo } from '../components/Logo';
import { NotificationBell } from '../components/NotificationBell';
import { DemoBanner } from './PublicLayout';

export interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

export function DashboardLayout({ nav, title }: { nav: NavItem[]; title: string }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const go = useNavigate();
  useEffect(() => setOpen(false), [loc.pathname]);
  const side = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 py-5"><Logo to={nav[0].to} /><span className="rounded-full bg-ink px-2 py-0.5 text-[10px] uppercase tracking-wider text-paper">{title}</span></div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3" aria-label={`${title} navigation`}>
        {nav.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => clsx('flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition', isActive ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-ink/5')}>
            <n.icon className="h-4 w-4" aria-hidden />{n.label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-line p-3 text-sm">
        <NavLink to="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-ink-2 hover:bg-ink/5"><ExternalLink className="h-4 w-4" />View marketplace</NavLink>
        <button onClick={async () => { await logout(); go('/'); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-ink-2 hover:bg-ink/5"><LogOut className="h-4 w-4" />Sign out</button>
      </div>
    </div>
  );
  return (
    <div className="min-h-screen">
      <DemoBanner />
      <div className="flex">
        <aside className="sticky top-(--sa-top) hidden h-[calc(100dvh-1.75rem-var(--sa-top))] w-60 shrink-0 border-r border-line bg-paper-2/40 lg:block">{side}</aside>
        {open && <div className="fixed inset-0 z-40 bg-ink/40 lg:hidden" onClick={() => setOpen(false)}><aside className="h-full w-64 bg-paper pb-(--sa-bottom) pt-(--sa-top)" onClick={(e) => e.stopPropagation()}>{side}</aside></div>}
        <div className="min-w-0 flex-1">
          <header className="sticky top-(--sa-top) z-30 flex h-14 items-center gap-3 border-b border-line bg-paper/85 px-4 backdrop-blur sm:px-8">
            <button className="rounded-full p-2 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
            <p className="text-sm text-muted">{user?.role === 'SELLER' ? user.sellerProfile?.businessName : 'Platform governance'}</p>
            <div className="ml-auto flex items-center gap-2"><NotificationBell /><span className="hidden text-sm text-ink-2 sm:block">{user?.name}</span></div>
          </header>
          <main id="main" className="mx-auto max-w-7xl px-4 pb-[calc(2rem+var(--sa-bottom))] pt-8 sm:px-8"><Outlet /></main>
        </div>
      </div>
    </div>
  );
}
