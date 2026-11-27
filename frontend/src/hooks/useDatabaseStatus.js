import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchDatabaseHealth } from '../services/healthService.js';

const INITIAL_STATE = {
  status: 'loading',
  connected: false,
  serverVersion: null,
  latencyMs: null,
  checkedAt: null,
  error: null,
};

/**
 * Comprueba el estado real de PostgreSQL mediante /api/health/database.
 * Es independiente del estado del proceso HTTP del backend.
 *
 * @returns {{
 *   status: 'loading' | 'online' | 'offline',
 *   connected: boolean,
 *   serverVersion: string | null,
 *   latencyMs: number | null,
 *   checkedAt: Date | null,
 *   error: string | null,
 *   check: () => Promise<void>,
 * }}
 */
export function useDatabaseStatus() {
  const [state, setState] = useState(INITIAL_STATE);
  const controllerRef = useRef(null);

  const check = useCallback(async () => {
    controllerRef.current?.abort();

    const controller = new AbortController();
    controllerRef.current = controller;

    setState((previous) => ({ ...previous, status: 'loading', error: null }));

    try {
      const result = await fetchDatabaseHealth({ signal: controller.signal });

      if (controller.signal.aborted) {
        return;
      }

      setState({
        status: result.connected ? 'online' : 'offline',
        connected: result.connected,
        serverVersion: result.serverVersion,
        latencyMs: result.latencyMs,
        checkedAt: result.checkedAt ? new Date(result.checkedAt) : new Date(),
        error: result.connected
          ? null
          : 'El backend no pudo conectarse con PostgreSQL. Revisa la configuración de la base de datos.',
      });
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }

      setState({
        status: 'offline',
        connected: false,
        serverVersion: null,
        latencyMs: null,
        checkedAt: new Date(),
        error: error.message ?? 'No se pudo comprobar el estado de PostgreSQL.',
      });
    }
  }, []);

  useEffect(() => {
    check();

    return () => {
      controllerRef.current?.abort();
    };
  }, [check]);

  return { ...state, check };
}
