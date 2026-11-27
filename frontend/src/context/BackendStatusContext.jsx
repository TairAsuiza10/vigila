import { createContext, useContext, useMemo } from 'react';
import { useBackendHealth } from '../hooks/useBackendHealth.js';
import { useDatabaseStatus } from '../hooks/useDatabaseStatus.js';

const BackendStatusContext = createContext(null);

/**
 * Provee un único estado de conexión con el backend y con PostgreSQL para toda la aplicación.
 * Monta cada comprobación una sola vez, de modo que navegar entre vistas no
 * genera solicitudes adicionales.
 */
export function BackendStatusProvider({ children }) {
  const { status, data, error, latencyMs, checkedAt, check } = useBackendHealth();
  const database = useDatabaseStatus();

  const value = useMemo(
    () => ({
      status,
      data,
      error,
      latencyMs,
      checkedAt,
      retry: check,
      database: {
        status: database.status,
        connected: database.connected,
        serverVersion: database.serverVersion,
        latencyMs: database.latencyMs,
        checkedAt: database.checkedAt,
        error: database.error,
        retry: database.check,
      },
    }),
    [
      status,
      data,
      error,
      latencyMs,
      checkedAt,
      check,
      database.status,
      database.connected,
      database.serverVersion,
      database.latencyMs,
      database.checkedAt,
      database.error,
      database.check,
    ],
  );

  return <BackendStatusContext.Provider value={value}>{children}</BackendStatusContext.Provider>;
}

/**
 * Accede al estado compartido del backend, al de PostgreSQL y a sus reintentos.
 *
 * @returns {{
 *   status: 'loading' | 'online' | 'offline',
 *   data: object | null,
 *   error: string | null,
 *   latencyMs: number | null,
 *   checkedAt: Date | null,
 *   retry: () => Promise<void>,
 *   database: {
 *     status: 'loading' | 'online' | 'offline',
 *     connected: boolean,
 *     serverVersion: string | null,
 *     latencyMs: number | null,
 *     checkedAt: Date | null,
 *     error: string | null,
 *     retry: () => Promise<void>,
 *   },
 * }}
 */
export function useBackendStatus() {
  const context = useContext(BackendStatusContext);

  if (!context) {
    throw new Error('useBackendStatus debe usarse dentro de BackendStatusProvider.');
  }

  return context;
}
