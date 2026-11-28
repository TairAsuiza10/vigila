import { useCallback, useEffect, useState } from 'react';
import { fetchAudit } from '../services/auditService.js';

const INITIAL_STATE = { status: 'loading', entries: [], meta: null, error: null };

/**
 * @param {{ search?: string, action?: string | null, from?: string, to?: string, limit?: number, offset?: number }} [filters]
 */
export function useAudit({
  search = '',
  action = null,
  from = '',
  to = '',
  limit = 50,
  offset = 0,
} = {}) {
  const [state, setState] = useState(INITIAL_STATE);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, status: 'loading', error: null }));

    fetchAudit({ search, action, from, to, limit, offset, signal: controller.signal })
      .then(({ entries, meta }) => {
        if (!controller.signal.aborted) {
          setState({ status: 'ready', entries, meta, error: null });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted || error.name === 'AbortError') {
          return;
        }

        setState((previous) => ({
          status: 'error',
          entries: previous.entries,
          meta: previous.meta,
          error: error.message ?? 'No se pudo cargar la auditoría.',
        }));
      });

    return () => controller.abort();
  }, [search, action, from, to, limit, offset, reloadToken]);

  return { ...state, reload };
}
