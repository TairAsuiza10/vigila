/**
 * Asignación local de grabaciones a los cuatro canales del monitor.
 * Se guarda en localStorage; no representa una transmisión en directo.
 */

export const CHANNEL_COUNT = 4;
export const CHANNEL_STORAGE_KEY = 'vigila.monitor.channels.v1';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * @param {number} channelId
 * @returns {{ channelId: number, cameraId: string, recordingId: string }}
 */
function emptyChannel(channelId) {
  return { channelId, cameraId: '', recordingId: '' };
}

/**
 * @param {number} [count]
 * @returns {Array<{ channelId: number, cameraId: string, recordingId: string }>}
 */
export function createDefaultChannels(count = CHANNEL_COUNT) {
  return Array.from({ length: count }, (_, index) => emptyChannel(index + 1));
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function normalizeId(value) {
  return typeof value === 'string' && UUID_PATTERN.test(value) ? value : '';
}

/**
 * Interpreta el contenido guardado en localStorage sin confiar en su formato.
 *
 * @param {unknown} raw Texto JSON u objeto ya interpretado.
 * @param {number} [count]
 * @returns {Array<{ channelId: number, cameraId: string, recordingId: string }>}
 */
export function parseChannelAssignments(raw, count = CHANNEL_COUNT) {
  const channels = createDefaultChannels(count);

  if (raw === null || raw === undefined || raw === '') {
    return channels;
  }

  let parsed = raw;

  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return channels;
    }
  }

  if (!Array.isArray(parsed)) {
    return channels;
  }

  for (const item of parsed) {
    if (!item || typeof item !== 'object') {
      continue;
    }

    const channelId = Number(item.channelId);

    if (!Number.isInteger(channelId) || channelId < 1 || channelId > count) {
      continue;
    }

    channels[channelId - 1] = {
      channelId,
      cameraId: normalizeId(item.cameraId),
      recordingId: normalizeId(item.recordingId),
    };
  }

  return channels;
}

/**
 * @param {Array<{ channelId: number, cameraId: string, recordingId: string }>} channels
 * @returns {string}
 */
export function serializeChannelAssignments(channels) {
  return JSON.stringify(parseChannelAssignments(channels));
}

/**
 * Devuelve una copia con los cambios del canal indicado.
 *
 * @param {Array<{ channelId: number, cameraId: string, recordingId: string }>} channels
 * @param {number} channelId
 * @param {{ cameraId?: string, recordingId?: string }} patch
 * @returns {Array<{ channelId: number, cameraId: string, recordingId: string }>}
 */
export function updateChannelAssignment(channels, channelId, patch) {
  return channels.map((channel) => {
    if (channel.channelId !== channelId) {
      return channel;
    }

    const nextCameraId =
      patch.cameraId !== undefined ? normalizeId(patch.cameraId) : channel.cameraId;
    const nextRecordingId =
      patch.recordingId !== undefined ? normalizeId(patch.recordingId) : channel.recordingId;

    return {
      channelId,
      cameraId: nextCameraId,
      recordingId: nextRecordingId,
    };
  });
}

/**
 * Limpia cámara y grabación de un canal.
 *
 * @param {Array<{ channelId: number, cameraId: string, recordingId: string }>} channels
 * @param {number} channelId
 * @returns {Array<{ channelId: number, cameraId: string, recordingId: string }>}
 */
export function clearChannelAssignment(channels, channelId) {
  return updateChannelAssignment(channels, channelId, {
    cameraId: '',
    recordingId: '',
  });
}
