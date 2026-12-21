import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Heart, Home as HomeIcon, LayoutDashboard, LogIn, Menu, MessageCircle, Package, Search, ShoppingBag, Sparkles, Store, User as UserIcon, X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { useAuth } from '../auth/AuthContext';
import { api } from '../lib/api';
import type { Cart } from '../types';
import { Logo } from '../components/Logo';
import { NotificationBell } from '../components/NotificationBell';
import { AssistantWidget } from '../components/AssistantWidget';
import { btn } from '../components/ui/Button';
import { InstallBanner } from '../features/app/InstallBanner';

const NAV = [
  { to: '/marketplace', label: 'Marketplace' },
  { to: '/designers', label: 'Designers' },
  { to: '/studio', label: 'Loome Studio' },
];

export function DemoBanner() {
  if (import.meta.env.VITE_HIDE_DEMO_BANNER === 'true') return null;
  return (
    <div className="bg-ink px-4 py-1.5 text-center text-[11px] tracking-wide text-paper/80">
      <span className="hidden sm:inline">Development build · all designers, products, orders and reviews shown are fictional demo data · payments use a simulated gateway</span>
      <span className="sm:hidden">Demo build · fictional data · simulated payments</span>
    </div>
  );
}

export function PublicLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const nav = useNavigate();
  const loc = useLocation();
  const isCustomer = user?.role === 'CUSTOMER';
  const cart = useQuery({ queryKey: ['cart'], queryFn: () => api.get<Cart>('/me/cart'), enabled: isCustomer });
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim()) nav(`/marketplace?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-paper">Skip to content</a>
      <DemoBanner />
      <header className="sticky top-(--sa-top) z-30 border-b border-line/70 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
          <button className="rounded-full p-2 md:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} className={({ isActive }) => clsx('rounded-full px-3.5 py-2 text-sm transition', isActive ? 'bg-ink/5 text-ink' : 'text-ink-2 hover:text-ink')}>{n.label}</NavLink>
            ))}
          </nav>
          <form onSubmit={submit} className="ml-auto hidden max-w-xs flex-1 lg:block" role="search">
            <label className="relative block">
              <span className="sr-only">Search LOOME</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sarees, designers, cities…" className="h-10 w-full rounded-full border border-line bg-white/70 pl-10 pr-4 text-sm placeholder:text-muted focus:border-ink focus:outline-none" />
            </label>
          </form>
          <div className="ml-auto flex items-center gap-1 lg:ml-0">
            {user ? (
              <>
                {isCustomer && (
                  <>
                    <Link to="/favorites" className="hidden rounded-full p-2 text-ink-2 hover:bg-ink/5 sm:block" aria-label="Favorites"><Heart className="h-[18px] w-[18px]" /></Link>
                    <Link to="/messages" className="hidden rounded-full p-2 text-ink-2 hover:bg-ink/5 sm:block" aria-label="Messages"><MessageCircle className="h-[18px] w-[18px]" /></Link>
                  </>
                )}
                <NotificationBell />
                {isCustomer && (
                  <Link to="/cart" className="relative rounded-full p-2 text-ink-2 hover:bg-ink/5" aria-label={`Cart, ${cart.data?.count ?? 0} items`}>
                    <ShoppingBag className="h-[18px] w-[18px]" />
                    {!!cart.data?.count && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[9px] font-semibold text-paper">{cart.data.count}</span>}
                  </Link>
                )}
                <div className="group relative">
                  <button className="flex items-center gap-2 rounded-full p-2 text-ink-2 hover:bg-ink/5" aria-label="Account menu"><UserIcon className="h-[18px] w-[18px]" /></button>
                  <div className="invisible absolute right-0 z-40 mt-1 w-52 rounded-2xl border border-line bg-paper p-1.5 opacity-0 shadow-lift transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                    <p className="truncate px-3 py-2 text-xs text-muted">{user.email}</p>
                    {user.role === 'SELLER' && <Link to="/seller" className="block rounded-xl px-3 py-2 text-sm hover:bg-paper-2">Seller dashboard</Link>}
                    {user.role === 'ADMIN' && <Link to="/admin" className="block rounded-xl px-3 py-2 text-sm hover:bg-paper-2">Admin portal</Link>}
                    {isCustomer && (
                      <>
                        <Link to="/orders" className="block rounded-xl px-3 py-2 text-sm hover:bg-paper-2">My orders</Link>
                        <Link to="/profile" className="block rounded-xl px-3 py-2 text-sm hover:bg-paper-2">Profile & measurements</Link>
                      </>
                    )}
                    <button onClick={async () => { await logout(); nav('/'); }} className="block w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-paper-2">Sign out</button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <Link to="/login" className={btn('ghost', 'sm', 'hidden sm:inline-flex')}>Sign in</Link>
                <Link to="/register" className={btn('primary', 'sm')}>Join LOOME</Link>
              </>
            )}
          </div>
        </div>
        {open && (
          <nav className="border-t border-line px-4 pb-4 md:hidden" aria-label="Mobile">
            <form onSubmit={submit} className="py-3"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search LOOME" className="input" aria-label="Search" /></form>
            {[...NAV, ...(isCustomer ? [{ to: '/orders', label: 'My orders' }, { to: '/favorites', label: 'Favorites' }, { to: '/messages', label: 'Messages' }, { to: '/profile', label: 'Profile' }] : []), ...(user?.role === 'SELLER' ? [{ to: '/seller', label: 'Seller dashboard' }] : []), ...(user?.role === 'ADMIN' ? [{ to: '/admin', label: 'Admin portal' }] : []), { to: '/app', label: 'Get the app' }, ...(user ? [] : [{ to: '/login', label: 'Sign in' }])].map((n) => (
              <NavLink key={n.to} to={n.to} className="block border-b border-line/60 py-3 text-[15px]">{n.label}</NavLink>
            ))}
          </nav>
        )}
      </header>
      <main id="main" className="flex-1"><Outlet /></main>
      <Footer />
      <div className="h-(--tabbar-h) md:hidden" aria-hidden />
      <InstallBanner />
      <AssistantWidget />
      <MobileTabBar />
    </div>
  );
}

/** App-style bottom navigation on phones. */
function MobileTabBar() {
  const { user } = useAuth();
  const tabs = [
    { to: '/', label: 'Home', icon: HomeIcon, end: true },
    { to: '/marketplace', label: 'Shop', icon: Store },
    { to: '/studio', label: 'Studio', icon: Sparkles },
    ...(user?.role === 'CUSTOMER'
      ? [{ to: '/orders', label: 'Orders', icon: Package }, { to: '/profile', label: 'Account', icon: UserIcon }]
      : user?.role === 'SELLER'
        ? [{ to: '/seller', label: 'Dashboard', icon: LayoutDashboard }]
        : user?.role === 'ADMIN'
          ? [{ to: '/admin', label: 'Admin', icon: LayoutDashboard }]
          : [{ to: '/login', label: 'Sign in', icon: LogIn }]),
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 pb-(--sa-bottom) backdrop-blur-md md:hidden" aria-label="App">
      <ul className="flex h-[3.75rem]">
        {tabs.map((t) => (
          <li key={t.to} className="flex-1">
            <NavLink to={t.to} end={'end' in t} className={({ isActive }) => clsx('flex h-full flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium transition', isActive ? 'text-ink' : 'text-muted')}>
              {({ isActive }) => (<><t.icon className={clsx('h-5 w-5', isActive && 'stroke-[2.25]')} aria-hidden />{t.label}</>)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Footer() {
  return (
    <footer className="mt-24 border-t border-line bg-paper-2/60">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-3 max-w-sm font-display text-lg text-ink-2">Where Local Craft Meets Intelligent Fashion.</p>
          <p className="mt-2 max-w-sm text-sm text-muted">A marketplace connecting customers with independent tailors, designers and boutiques.</p>
        </div>
        <div>
          <p className="eyebrow mb-3">Explore</p>
          <ul className="space-y-2 text-sm text-ink-2">
            <li><Link to="/marketplace" className="hover:text-ink">Marketplace</Link></li>
            <li><Link to="/designers" className="hover:text-ink">Find a designer</Link></li>
            <li><Link to="/studio" className="hover:text-ink">Loome Studio</Link></li>
            <li><Link to="/app" className="hover:text-ink">Get the app</Link></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-3">For creators</p>
          <ul className="space-y-2 text-sm text-ink-2">
            <li><Link to="/register?role=seller" className="hover:text-ink">Sell on LOOME</Link></li>
            <li><Link to="/login" className="hover:text-ink">Seller sign in</Link></li>
          </ul>
        </div>
      </div>
      <p className="border-t border-line py-5 text-center text-xs text-muted">© {new Date().getFullYear()} LOOME · Student prototype</p>
    </footer>
  );
}
