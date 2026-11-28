import { useCallback, useEffect, useState } from 'react';
import { fetchMediaHealth } from '../services/healthService.js';

const INITIAL_STATE = {
  status: 'loading',
  data: null,
  error: null,
};

/**
 * Estado real de FFmpeg, FFprobe y almacenamiento local.
 *
 * @returns {{
 *   status: 'loading' | 'ready' | 'error',
 *   data: object | null,
 *   error: string | null,
 *   reload: () => void,
 * }}
 */
export function useMediaHealth() {
  const [state, setState] = useState(INITIAL_STATE);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    setState((previous) => ({ ...previous, status: 'loading', error: null }));

    fetchMediaHealth({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setState({ status: 'ready', data, error: null });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted || error.name === 'AbortError') {
          return;
        }

        setState((previous) => ({
          status: 'error',
          data: previous.data,
          error: error.message ?? 'No se pudo consultar el estado multimedia.',
        }));
      });

    return () => {
      controller.abort();
    };
  }, [reloadToken]);

  return { ...state, reload };
}
