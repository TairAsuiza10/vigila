import { useCallback, useEffect, useState } from 'react';
import { fetchUsers } from '../services/userService.js';

const INITIAL_STATE = { status: 'loading', users: [], meta: null, error: null };

/**
 * @param {{ search?: string, role?: string | null, active?: boolean | null, limit?: number, offset?: number }} [filters]
 */
export function useUsers({
  search = '',
  role = null,
  active = null,
  limit = 25,
  offset = 0,
} = {}) {
  const [state, setState] = useState(INITIAL_STATE);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, status: 'loading', error: null }));

    fetchUsers({ search, role, active, limit, offset, signal: controller.signal })
      .then(({ users, meta }) => {
        if (!controller.signal.aborted) {
          setState({ status: 'ready', users, meta, error: null });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted || error.name === 'AbortError') {
          return;
        }

        setState((previous) => ({
          status: 'error',
          users: previous.users,
          meta: previous.meta,
          error: error.message ?? 'No se pudo cargar el listado de usuarios.',
        }));
      });

    return () => controller.abort();
  }, [search, role, active, limit, offset, reloadToken]);

  return { ...state, reload };
}
