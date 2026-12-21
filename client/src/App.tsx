import { lazy, Suspense } from 'react';
import { createBrowserRouter, Link, Navigate, RouterProvider } from 'react-router';
import { BarChart3, BadgeCheck, Boxes, FileText, Gauge, IndianRupee, KeyRound, LayoutDashboard, MessageCircle, Package, Receipt, Scale, Settings, ShieldCheck, ShoppingBag, Star, Store, User, Users, Wallet } from 'lucide-react';
import { PublicLayout } from './layouts/PublicLayout';
import { DashboardLayout, type NavItem } from './layouts/DashboardLayout';
import { RequireRole } from './auth/RequireRole';
import { PageLoader } from './components/ui/States';
import { ButtonLink } from './components/ui/Button';
import Home from './pages/Home';

// Route-level code splitting keeps the customer bundle small.
const Marketplace = lazy(() => import('./pages/Marketplace'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const Designers = lazy(() => import('./pages/Designers'));
const DesignerProfile = lazy(() => import('./pages/DesignerProfile'));
const Studio = lazy(() => import('./pages/Studio'));
const GetApp = lazy(() => import('./pages/GetApp'));
const Cart = lazy(() => import('./pages/Cart'));
const Checkout = lazy(() => import('./pages/Checkout'));
const Orders = lazy(() => import('./pages/Orders'));
const OrderDetail = lazy(() => import('./pages/OrderDetail'));
const Profile = lazy(() => import('./pages/Profile'));
const AccountSecurity = lazy(() => import('./pages/Profile').then((m) => ({ default: m.SecurityPage })));
const Favorites = lazy(() => import('./pages/Favorites'));
const Messages = lazy(() => import('./pages/Messages'));
const Auth = { Login: lazy(() => import('./pages/Auth').then((m) => ({ default: m.Login }))), Register: lazy(() => import('./pages/Auth').then((m) => ({ default: m.Register }))), Verify: lazy(() => import('./pages/Auth').then((m) => ({ default: m.VerifyEmail }))), Forgot: lazy(() => import('./pages/Auth').then((m) => ({ default: m.ForgotPassword }))), Reset: lazy(() => import('./pages/Auth').then((m) => ({ default: m.ResetPassword }))) };

const s = (load: () => Promise<Record<string, unknown>>, name = 'default') => lazy(() => load().then((m) => ({ default: m[name] as React.ComponentType })));
const Seller = {
  Overview: s(() => import('./pages/seller/Overview')), Products: s(() => import('./pages/seller/Products')), ProductForm: s(() => import('./pages/seller/Products'), 'ProductForm'),
  Inventory: s(() => import('./pages/seller/Products'), 'Inventory'), Orders: s(() => import('./pages/seller/Business'), 'SellerOrders'), Customers: s(() => import('./pages/seller/Business'), 'SellerCustomers'),
  Earnings: s(() => import('./pages/seller/Business'), 'SellerEarnings'), Analytics: s(() => import('./pages/seller/Business'), 'SellerAnalytics'), Capacity: s(() => import('./pages/seller/Business'), 'SellerCapacity'),
  Quotes: s(() => import('./pages/seller/Business'), 'SellerQuotes'), Reviews: s(() => import('./pages/seller/Business'), 'SellerReviews'), Profile: s(() => import('./pages/seller/Profile')),
};
const Admin = {
  Overview: s(() => import('./pages/admin/Overview')), Users: s(() => import('./pages/admin/People'), 'AdminUsers'), Sellers: s(() => import('./pages/admin/People'), 'AdminSellers'),
  Verification: s(() => import('./pages/admin/People'), 'AdminVerification'), Products: s(() => import('./pages/admin/Commerce'), 'AdminProducts'), Orders: s(() => import('./pages/admin/Commerce'), 'AdminOrders'),
  Payments: s(() => import('./pages/admin/Commerce'), 'AdminPayments'), Refunds: s(() => import('./pages/admin/Commerce'), 'AdminRefunds'), Disputes: s(() => import('./pages/admin/Commerce'), 'AdminDisputes'),
  Reviews: s(() => import('./pages/admin/Commerce'), 'AdminReviews'), Analytics: s(() => import('./pages/admin/Platform'), 'AdminAnalytics'), Audit: s(() => import('./pages/admin/Platform'), 'AdminAudit'),
  Settings: s(() => import('./pages/admin/Platform'), 'AdminSettings'),
};

const SELLER_NAV: NavItem[] = [
  { to: '/seller', label: 'Overview', icon: LayoutDashboard, end: true }, { to: '/seller/orders', label: 'Orders', icon: Package }, { to: '/seller/products', label: 'Products', icon: ShoppingBag },
  { to: '/seller/inventory', label: 'Inventory', icon: Boxes }, { to: '/seller/quotes', label: 'Quotes', icon: FileText }, { to: '/seller/capacity', label: 'Capacity', icon: Gauge },
  { to: '/seller/customers', label: 'Customers', icon: Users }, { to: '/seller/earnings', label: 'Earnings', icon: Wallet }, { to: '/seller/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/seller/reviews', label: 'Reviews', icon: Star }, { to: '/seller/messages', label: 'Messages', icon: MessageCircle }, { to: '/seller/profile', label: 'Profile & verification', icon: User },
  { to: '/seller/security', label: 'Sign-in security', icon: KeyRound },
];
const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true }, { to: '/admin/verification', label: 'Verification', icon: BadgeCheck }, { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/sellers', label: 'Sellers', icon: Store }, { to: '/admin/products', label: 'Products', icon: ShoppingBag }, { to: '/admin/orders', label: 'Orders', icon: Package },
  { to: '/admin/payments', label: 'Payments', icon: IndianRupee }, { to: '/admin/refunds', label: 'Refunds & payouts', icon: Receipt }, { to: '/admin/disputes', label: 'Disputes', icon: Scale },
  { to: '/admin/reviews', label: 'Reviews', icon: Star }, { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 }, { to: '/admin/audit-logs', label: 'Audit & security', icon: ShieldCheck },
  { to: '/admin/settings', label: 'Settings', icon: Settings }, { to: '/admin/security', label: 'My sign-in security', icon: KeyRound },
];

function NotFound({ forbidden }: { forbidden?: boolean }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-6 py-24 text-center">
      <p className="font-display text-7xl text-gold">{forbidden ? '403' : '404'}</p>
      <h1 className="mt-4 text-3xl">{forbidden ? "You don't have access to this page" : 'This page has wandered off'}</h1>
      <p className="mt-2 text-sm text-muted">{forbidden ? 'Sign in with an account that has the right role.' : 'The link may be broken or the item removed.'}</p>
      <div className="mt-6 flex gap-2"><ButtonLink to="/">Go home</ButtonLink><Link to="/marketplace" className="link self-center px-3 text-sm">Marketplace</Link></div>
    </div>
  );
}

const S = (el: React.ReactNode) => <Suspense fallback={<PageLoader />}>{el}</Suspense>;

const router = createBrowserRouter([
  { path: '/login', element: S(<Auth.Login />) },
  { path: '/register', element: S(<Auth.Register />) },
  { path: '/verify-email', element: S(<Auth.Verify />) },
  { path: '/forgot-password', element: S(<Auth.Forgot />) },
  { path: '/reset-password', element: S(<Auth.Reset />) },
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/marketplace', element: S(<Marketplace />) },
      { path: '/products/:slug', element: S(<ProductDetail />) },
      { path: '/designers', element: S(<Designers />) },
      { path: '/designers/:slug', element: S(<DesignerProfile />) },
      { path: '/studio', element: S(<Studio />) },
        { path: '/app', element: S(<GetApp />) },
      { path: '/forbidden', element: <NotFound forbidden /> },
      {
        element: <RequireRole roles={['CUSTOMER']} />,
        children: [
          { path: '/cart', element: S(<Cart />) }, { path: '/checkout', element: S(<Checkout />) }, { path: '/orders', element: S(<Orders />) },
          { path: '/orders/:id', element: S(<OrderDetail />) }, { path: '/profile', element: S(<Profile />) }, { path: '/favorites', element: S(<Favorites />) },
          { path: '/messages', element: S(<Messages />) },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    element: <RequireRole roles={['SELLER']} />,
    children: [{
      path: '/seller', element: <DashboardLayout nav={SELLER_NAV} title="Seller" />,
      children: [
        { index: true, element: S(<Seller.Overview />) }, { path: 'products', element: S(<Seller.Products />) }, { path: 'products/:id', element: S(<Seller.ProductForm />) },
        { path: 'inventory', element: S(<Seller.Inventory />) }, { path: 'orders', element: S(<Seller.Orders />) }, { path: 'orders/:id', element: S(<OrderDetail />) },
        { path: 'customers', element: S(<Seller.Customers />) }, { path: 'earnings', element: S(<Seller.Earnings />) }, { path: 'analytics', element: S(<Seller.Analytics />) },
        { path: 'capacity', element: S(<Seller.Capacity />) }, { path: 'quotes', element: S(<Seller.Quotes />) }, { path: 'reviews', element: S(<Seller.Reviews />) },
        { path: 'messages', element: S(<Messages />) }, { path: 'profile', element: S(<Seller.Profile />) }, { path: 'security', element: S(<AccountSecurity />) },
      ],
    }],
  },
  {
    element: <RequireRole roles={['ADMIN']} />,
    children: [{
      path: '/admin', element: <DashboardLayout nav={ADMIN_NAV} title="Admin" />,
      children: [
        { index: true, element: S(<Admin.Overview />) }, { path: 'users', element: S(<Admin.Users />) }, { path: 'sellers', element: S(<Admin.Sellers />) },
        { path: 'verification', element: S(<Admin.Verification />) }, { path: 'products', element: S(<Admin.Products />) }, { path: 'orders', element: S(<Admin.Orders />) },
        { path: 'orders/:id', element: S(<OrderDetail />) }, { path: 'payments', element: S(<Admin.Payments />) }, { path: 'refunds', element: S(<Admin.Refunds />) },
        { path: 'disputes', element: S(<Admin.Disputes />) }, { path: 'reviews', element: S(<Admin.Reviews />) }, { path: 'analytics', element: S(<Admin.Analytics />) },
        { path: 'audit-logs', element: S(<Admin.Audit />) }, { path: 'settings', element: S(<Admin.Settings />) }, { path: 'security', element: S(<AccountSecurity />) },
      ],
    }],
  },
  { path: '/seller/*', element: <Navigate to="/seller" /> },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
