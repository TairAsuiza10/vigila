import { useCallback, useEffect, useState } from 'react';
import { fetchEvents } from '../services/eventService.js';

const INITIAL_STATE = { status: 'loading', events: [], meta: null, error: null };

/**
 * @param {{
 *   search?: string, cameraId?: string | null, type?: string | null,
 *   severity?: string | null, status?: string | null, from?: string, to?: string,
 *   limit?: number, offset?: number,
 * }} [filters]
 */
export function useEvents({
  search = '',
  cameraId = null,
  type = null,
  severity = null,
  status = null,
  from = '',
  to = '',
  limit = 25,
  offset = 0,
} = {}) {
  const [state, setState] = useState(INITIAL_STATE);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, status: 'loading', error: null }));

    fetchEvents({
      search,
      cameraId,
      type,
      severity,
      status,
      from,
      to,
      limit,
      offset,
      signal: controller.signal,
    })
      .then(({ events, meta }) => {
        if (!controller.signal.aborted) {
          setState({ status: 'ready', events, meta, error: null });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted || error.name === 'AbortError') {
          return;
        }

        setState((previous) => ({
          status: 'error',
          events: previous.events,
          meta: previous.meta,
          error: error.message ?? 'No se pudo cargar el listado de eventos.',
        }));
      });

    return () => controller.abort();
  }, [search, cameraId, type, severity, status, from, to, limit, offset, reloadToken]);

  return { ...state, reload };
}
