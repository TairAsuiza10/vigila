import { Loader2 } from 'lucide-react';
import { Navigate, useLocation } from 'react-router';
import { ACCESS_DENIED_ROUTE, LOGIN_ROUTE } from '../../config/navigation.js';
import { useAuth } from '../../context/AuthContext.jsx';

/**
 * Bloquea el acceso a las vistas privadas hasta comprobar la sesión.
 *
 * @param {{ children: import('react').ReactNode }} props
 */
export function ProtectedRoute({ children }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="auth-loading" role="status">
        <Loader2 size={22} className="spin" aria-hidden="true" />
        <p>Comprobando sesión…</p>
      </div>
    );
  }

  if (status !== 'authenticated') {
    return <Navigate to={LOGIN_ROUTE} replace state={{ from: location.pathname }} />;
  }

  return children;
}

/**
 * Restringe una vista a los roles indicados.
 *
 * @param {{ roles: string[], children: import('react').ReactNode }} props
 */
export function RequireRole({ roles, children }) {
  const { hasRole } = useAuth();

  if (!roles.some((role) => hasRole(role))) {
    return <Navigate to={ACCESS_DENIED_ROUTE} replace />;
  }

  return children;
}
