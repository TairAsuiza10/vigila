import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AUTH_EXPIRED_EVENT,
  ensureCsrfToken,
} from '../services/apiClient.js';
import {
  fetchCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
} from '../services/authService.js';

const AuthContext = createContext(null);

const INITIAL_STATE = {
  status: 'loading',
  user: null,
  message: null,
};

/**
 * @param {string | null | undefined} code
 * @returns {string}
 */
function messageForCode(code) {
  if (code === 'SESSION_EXPIRED') {
    return 'Tu sesión expiró. Inicia sesión nuevamente.';
  }

  if (code === 'ACCOUNT_DISABLED') {
    return 'La cuenta fue desactivada. Contacta a un administrador.';
  }

  return 'Debes iniciar sesión para continuar.';
}

/**
 * Provee el usuario autenticado, su rol y las acciones de sesión.
 * Los tokens de sesión permanecen en cookies HttpOnly; nunca en localStorage.
 */
export function AuthProvider({ children }) {
  const [state, setState] = useState(INITIAL_STATE);

  const refresh = useCallback(async () => {
    try {
      const user = await fetchCurrentUser();
      setState({
        status: user ? 'authenticated' : 'anonymous',
        user,
        message: user ? null : 'Tu sesión terminó o la cuenta fue desactivada. Inicia sesión nuevamente.',
      });
    } catch {
      setState({
        status: 'anonymous',
        user: null,
        message: 'No se pudo comprobar la sesión. Verifica que el backend esté en ejecución.',
      });
    }
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      await ensureCsrfToken();
      const user = await fetchCurrentUser().catch(() => null);

      if (active) {
        setState({ status: user ? 'authenticated' : 'anonymous', user, message: null });
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleExpired(event) {
      setState({
        status: 'anonymous',
        user: null,
        message: messageForCode(event?.detail?.code),
      });
    }

    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);

    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    };
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const { user } = await loginRequest({ email, password });
    setState({ status: 'authenticated', user, message: null });
    return user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      setState({ status: 'anonymous', user: null, message: null });
    }
  }, []);

  const clearMessage = useCallback(() => {
    setState((previous) => ({ ...previous, message: null }));
  }, []);

  const value = useMemo(() => {
    const user = state.user;
    const role = user?.role ?? null;

    return {
      ...state,
      user,
      role,
      isAdmin: role === 'admin',
      canWrite: role === 'admin' || role === 'operator',
      hasRole: (...roles) => Boolean(role && roles.includes(role)),
      login,
      logout,
      refresh,
      clearMessage,
    };
  }, [state, login, logout, refresh, clearMessage]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * @returns {{
 *   status: 'loading' | 'authenticated' | 'anonymous',
 *   user: object | null,
 *   role: string | null,
 *   isAdmin: boolean,
 *   canWrite: boolean,
 *   hasRole: (...roles: string[]) => boolean,
 *   message: string | null,
 *   login: (credentials: { email: string, password: string }) => Promise<object>,
 *   logout: () => Promise<void>,
 *   refresh: () => Promise<void>,
 *   clearMessage: () => void,
 * }}
 */
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider.');
  }

  return context;
}
