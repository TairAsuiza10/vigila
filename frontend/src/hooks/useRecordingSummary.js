import { useCallback, useEffect, useState } from 'react';
import { fetchRecordingSummary } from '../services/recordingService.js';

const INITIAL_STATE = {
  status: 'loading',
  summary: null,
  error: null,
};

/**
 * Totales reales de grabaciones para el dashboard.
 *
 * @returns {{
 *   status: 'loading' | 'ready' | 'error',
 *   summary: {
 *     total: number, ready: number, processing: number, failed: number, totalSizeBytes: number,
 *   } | null,
 *   error: string | null,
 *   reload: () => void,
 * }}
 */
export function useRecordingSummary() {
  const [state, setState] = useState(INITIAL_STATE);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    setState((previous) => ({ ...previous, status: 'loading', error: null }));

    fetchRecordingSummary({ signal: controller.signal })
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
          error: error.message ?? 'No se pudo consultar el total de grabaciones.',
        }));
      });

    return () => {
      controller.abort();
    };
  }, [reloadToken]);

  useEffect(() => {
    if (!state.summary || state.summary.processing < 1) {
      return undefined;
    }

    const timer = setTimeout(reload, 3000);
    return () => clearTimeout(timer);
  }, [state.summary, reload]);

  return { ...state, reload };
}
