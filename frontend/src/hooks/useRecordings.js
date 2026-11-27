import { useCallback, useEffect, useState } from 'react';
import { fetchRecordings } from '../services/recordingService.js';

const INITIAL_STATE = {
  status: 'loading',
  recordings: [],
  meta: null,
  error: null,
};

/**
 * Carga grabaciones y consulta de nuevo el listado mientras haya archivos en
 * procesamiento, para reflejar el resultado de FFprobe/FFmpeg.
 *
 * @param {{
 *   search?: string,
 *   cameraId?: string | null,
 *   from?: string,
 *   to?: string,
 *   status?: string | null,
 *   limit?: number,
 *   offset?: number,
 * }} [filters]
 * @returns {{
 *   status: 'loading' | 'ready' | 'error',
 *   recordings: Array<object>,
 *   meta: object | null,
 *   error: string | null,
 *   reload: () => void,
 * }}
 */
export function useRecordings({
  search = '',
  cameraId = null,
  from = '',
  to = '',
  status = null,
  limit = 24,
  offset = 0,
} = {}) {
  const [state, setState] = useState(INITIAL_STATE);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    setState((previous) => ({ ...previous, status: 'loading', error: null }));

    fetchRecordings({ search, cameraId, from, to, status, limit, offset, signal: controller.signal })
      .then(({ recordings, meta }) => {
        if (controller.signal.aborted) {
          return;
        }

        setState({ status: 'ready', recordings, meta, error: null });
      })
      .catch((error) => {
        if (controller.signal.aborted || error.name === 'AbortError') {
          return;
        }

        setState((previous) => ({
          status: 'error',
          recordings: previous.recordings,
          meta: previous.meta,
          error: error.message ?? 'No se pudo cargar el listado de grabaciones.',
        }));
      });

    return () => {
      controller.abort();
    };
  }, [search, cameraId, from, to, status, limit, offset, reloadToken]);

  useEffect(() => {
    if (!state.meta || state.meta.processing < 1) {
      return undefined;
    }

    const timer = setTimeout(reload, 2500);
    return () => clearTimeout(timer);
  }, [state.meta, reload]);

  return { ...state, reload };
}
