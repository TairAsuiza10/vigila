import { useCallback, useEffect, useState } from 'react';
import { fetchEventSummary } from '../services/eventService.js';

const INITIAL_STATE = { status: 'loading', summary: null, error: null };

/**
 * Totales reales de eventos para el dashboard.
 */
export function useEventSummary() {
  const [state, setState] = useState(INITIAL_STATE);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, status: 'loading', error: null }));

    fetchEventSummary({ signal: controller.signal })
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
          error: error.message ?? 'No se pudo consultar el resumen de eventos.',
        }));
      });

    return () => controller.abort();
  }, [reloadToken]);

  return { ...state, reload };
}
