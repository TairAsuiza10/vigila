import { useCallback, useEffect, useState } from 'react';
import { fetchCameraSummary } from '../services/cameraService.js';

const INITIAL_STATE = {
  status: 'loading',
  summary: null,
  error: null,
};

/**
 * Obtiene los totales reales de cámaras para los indicadores del dashboard.
 *
 * @returns {{
 *   status: 'loading' | 'ready' | 'error',
 *   summary: { total: number, enabled: number, disabled: number } | null,
 *   error: string | null,
 *   reload: () => void,
 * }}
 */
export function useCameraSummary() {
  const [state, setState] = useState(INITIAL_STATE);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    setState((previous) => ({ ...previous, status: 'loading', error: null }));

    fetchCameraSummary({ signal: controller.signal })
      .then((summary) => {
        if (!controller.signal.aborted) {
          setState({ status: 'ready', summary, error: null });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted || error.name === 'AbortError') {
          return;
        }

        setState((previous) => ({
          status: 'error',
          summary: previous.summary,
          error: error.message ?? 'No se pudo consultar el total de cámaras.',
        }));
      });

    return () => {
      controller.abort();
    };
  }, [reloadToken]);

  return { ...state, reload };
}
