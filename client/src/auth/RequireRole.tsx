import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './AuthContext';
import type { Role } from '../types';
import { PageLoader } from '../components/ui/States';
import { MfaSetupGate } from '../features/security/MfaSetupGate';

/**
 * Client-side route guard for UX only. The API enforces every permission
 * independently; never rely on this for security.
 */
export function RequireRole({ roles }: { roles?: Role[] }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/forbidden" replace />;
  // The API refuses these areas until setup is done (MFA_SETUP_REQUIRED); this just explains why.
  if (roles && user.mfaSetupRequired) return <MfaSetupGate />;
  return <Outlet />;
}
