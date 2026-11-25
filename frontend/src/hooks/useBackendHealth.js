import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchBackendHealth } from '../services/healthService.js';

const INITIAL_STATE = {
  status: 'loading',
  data: null,
  error: null,
  latencyMs: null,
  checkedAt: null,
};

/**
 * Gestiona el estado real de conexión con el backend.
 * Estados posibles: "loading", "online" y "offline".
 *
 * @returns {{
 *   status: 'loading' | 'online' | 'offline',
 *   data: object | null,
 *   error: string | null,
 *   latencyMs: number | null,
 *   checkedAt: Date | null,
 *   check: () => Promise<void>,
 * }}
 */
export function useBackendHealth() {
  const [state, setState] = useState(INITIAL_STATE);
  const controllerRef = useRef(null);

  const check = useCallback(async () => {
    controllerRef.current?.abort();

    const controller = new AbortController();
    controllerRef.current = controller;

    setState((previous) => ({ ...previous, status: 'loading', error: null }));

    try {
      const { data, latencyMs } = await fetchBackendHealth({ signal: controller.signal });

      if (controller.signal.aborted) {
        return;
      }

      setState({
        status: 'online',
        data,
        error: null,
        latencyMs,
        checkedAt: new Date(),
      });
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }

      setState({
        status: 'offline',
        data: null,
        error: error.message ?? 'Error desconocido al conectar con el backend.',
        latencyMs: null,
        checkedAt: new Date(),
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
