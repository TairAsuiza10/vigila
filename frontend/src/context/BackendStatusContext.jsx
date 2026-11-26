import { createContext, useContext, useMemo } from 'react';
import { useBackendHealth } from '../hooks/useBackendHealth.js';

const BackendStatusContext = createContext(null);

/**
 * Provee un único estado de conexión con el backend para toda la aplicación.
 * Monta useBackendHealth una sola vez, de modo que navegar entre vistas no
 * genera solicitudes adicionales a /api/health.
 */
export function BackendStatusProvider({ children }) {
  const { status, data, error, latencyMs, checkedAt, check } = useBackendHealth();

  const value = useMemo(
    () => ({ status, data, error, latencyMs, checkedAt, retry: check }),
    [status, data, error, latencyMs, checkedAt, check],
  );

  return <BackendStatusContext.Provider value={value}>{children}</BackendStatusContext.Provider>;
}

/**
 * Accede al estado compartido del backend y a la función de reintento.
 *
 * @returns {{
 *   status: 'loading' | 'online' | 'offline',
 *   data: object | null,
 *   error: string | null,
 *   latencyMs: number | null,
 *   checkedAt: Date | null,
 *   retry: () => Promise<void>,
 * }}
 */
export function useBackendStatus() {
  const context = useContext(BackendStatusContext);

  if (!context) {
    throw new Error('useBackendStatus debe usarse dentro de BackendStatusProvider.');
  }

  return context;
}
