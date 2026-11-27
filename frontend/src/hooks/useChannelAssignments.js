import { useCallback, useEffect, useState } from 'react';
import {
  CHANNEL_STORAGE_KEY,
  clearChannelAssignment,
  createDefaultChannels,
  parseChannelAssignments,
  serializeChannelAssignments,
  updateChannelAssignment,
} from '../utils/channelAssignments.js';

/**
 * @returns {Array<{ channelId: number, cameraId: string, recordingId: string }>}
 */
function readStoredChannels() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultChannels();
  }

  try {
    return parseChannelAssignments(window.localStorage.getItem(CHANNEL_STORAGE_KEY));
  } catch {
    return createDefaultChannels();
  }
}

/**
 * Asignaciones de grabaciones a los canales, persistidas en el navegador.
 *
 * @returns {{
 *   channels: Array<{ channelId: number, cameraId: string, recordingId: string }>,
 *   assign: (channelId: number, patch: { cameraId?: string, recordingId?: string }) => void,
 *   clear: (channelId: number) => void,
 * }}
 */
export function useChannelAssignments() {
  const [channels, setChannels] = useState(readStoredChannels);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }

    try {
      window.localStorage.setItem(CHANNEL_STORAGE_KEY, serializeChannelAssignments(channels));
    } catch {
      // Si el navegador bloquea localStorage, la asignación sigue en memoria.
    }
  }, [channels]);

  const assign = useCallback((channelId, patch) => {
    setChannels((previous) => updateChannelAssignment(previous, channelId, patch));
  }, []);

  const clear = useCallback((channelId) => {
    setChannels((previous) => clearChannelAssignment(previous, channelId));
  }, []);

  return { channels, assign, clear };
}
