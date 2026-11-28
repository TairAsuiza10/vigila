import { useCallback, useEffect, useState } from 'react';
import { fetchCameras } from '../services/cameraService.js';

const INITIAL_STATE = {
  status: 'loading',
  cameras: [],
  meta: null,
  error: null,
};

/**
 * Carga el listado de cámaras y lo recarga cuando cambian los filtros.
 * Cada cambio cancela la solicitud anterior para evitar respuestas fuera de orden.
 *
 * @param {{ search?: string, status?: string | null, limit?: number }} [filters]
 * @returns {{
 *   status: 'loading' | 'ready' | 'error',
 *   cameras: Array<object>,
 *   meta: object | null,
 *   error: string | null,
 *   reload: () => void,
 * }}
 */
export function useCameras({ search = '', status = null, limit = 50 } = {}) {
  const [state, setState] = useState(INITIAL_STATE);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    setState((previous) => ({ ...previous, status: 'loading', error: null }));

    fetchCameras({ search, status, limit, signal: controller.signal })
      .then(({ cameras, meta }) => {
        if (controller.signal.aborted) {
          return;
        }

        setState({ status: 'ready', cameras, meta, error: null });
      })
      .catch((error) => {
        if (controller.signal.aborted || error.name === 'AbortError') {
          return;
        }

        setState((previous) => ({
          status: 'error',
          cameras: previous.cameras,
          meta: previous.meta,
          error: error.message ?? 'No se pudo cargar el listado de cámaras.',
        }));
      });

    return () => {
      controller.abort();
    };
  }, [search, status, limit, reloadToken]);

  return { ...state, reload };
}
