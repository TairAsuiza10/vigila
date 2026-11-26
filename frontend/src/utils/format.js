/**
 * Formateadores puros para los datos del backend.
 * Devuelven "—" cuando el valor no existe o no es válido, para no mostrar "NaN".
 */

const PLACEHOLDER = '—';

/**
 * Convierte segundos de uptime en un texto breve.
 *
 * @param {number | null | undefined} seconds
 * @returns {string}
 */
export function formatUptime(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return PLACEHOLDER;
  }

  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainingSeconds = total % 60;

  if (hours > 0) {
    return `${hours} h ${minutes} min`;
  }

  if (minutes > 0) {
    return `${minutes} min ${remainingSeconds} s`;
  }

  return `${remainingSeconds} s`;
}

/**
 * Formatea una fecha ISO o un objeto Date en hora local (es-PE, 24 h).
 *
 * @param {string | Date | null | undefined} value
 * @returns {string}
 */
export function formatTimestamp(value) {
  if (value === null || value === undefined || value === '') {
    return PLACEHOLDER;
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return PLACEHOLDER;
  }

  return date.toLocaleString('es-PE', {
    dateStyle: 'short',
    timeStyle: 'medium',
    hour12: false,
  });
}

/**
 * Formatea una latencia en milisegundos.
 *
 * @param {number | null | undefined} milliseconds
 * @returns {string}
 */
export function formatLatency(milliseconds) {
  if (typeof milliseconds !== 'number' || !Number.isFinite(milliseconds) || milliseconds < 0) {
    return PLACEHOLDER;
  }

  return `${Math.round(milliseconds)} ms`;
}

export { PLACEHOLDER };
