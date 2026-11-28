/**
 * Limitador de intentos de inicio de sesión en memoria.
 * Suficiente para un prototipo local de un solo proceso; se reinicia con el servidor.
 */

export const DEFAULT_MAX_ATTEMPTS = 5;
export const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
export const DEFAULT_BLOCK_MS = 15 * 60 * 1000;
const MAX_ENTRIES = 10_000;

/**
 * @param {{
 *   maxAttempts?: number,
 *   windowMs?: number,
 *   blockMs?: number,
 *   maxEntries?: number,
 * }} [options]
 */
export function createLoginLimiter({
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
  windowMs = DEFAULT_WINDOW_MS,
  blockMs = DEFAULT_BLOCK_MS,
  maxEntries = MAX_ENTRIES,
} = {}) {
  /** @type {Map<string, { count: number, firstAt: number, blockedUntil: number }>} */
  const entries = new Map();

  function prune(now) {
    if (entries.size <= maxEntries) {
      return;
    }

    for (const [key, entry] of entries) {
      if (entry.blockedUntil <= now && now - entry.firstAt > windowMs) {
        entries.delete(key);
      }
    }
  }

  return {
    /**
     * @param {string} key
     * @param {number} [now]
     * @returns {{ allowed: boolean, retryAfterSeconds: number }}
     */
    check(key, now = Date.now()) {
      const entry = entries.get(key);

      if (!entry) {
        return { allowed: true, retryAfterSeconds: 0 };
      }

      if (entry.blockedUntil > now) {
        return {
          allowed: false,
          retryAfterSeconds: Math.max(1, Math.ceil((entry.blockedUntil - now) / 1000)),
        };
      }

      if (now - entry.firstAt > windowMs) {
        entries.delete(key);
      }

      return { allowed: true, retryAfterSeconds: 0 };
    },

    /**
     * @param {string} key
     * @param {number} [now]
     * @returns {{ blocked: boolean, retryAfterSeconds: number }}
     */
    registerFailure(key, now = Date.now()) {
      const entry = entries.get(key);
      const windowExpired = entry ? now - entry.firstAt > windowMs : false;
      const blockExpired = entry ? entry.blockedUntil > 0 && entry.blockedUntil <= now : false;

      if (!entry || windowExpired || blockExpired) {
        entries.set(key, { count: 1, firstAt: now, blockedUntil: 0 });
        prune(now);
        return { blocked: false, retryAfterSeconds: 0 };
      }

      entry.count += 1;

      if (entry.count >= maxAttempts) {
        entry.blockedUntil = now + blockMs;
        return {
          blocked: true,
          retryAfterSeconds: Math.ceil(blockMs / 1000),
        };
      }

      return { blocked: false, retryAfterSeconds: 0 };
    },

    /**
     * @param {string} key
     */
    reset(key) {
      entries.delete(key);
    },

    /** @returns {number} */
    get size() {
      return entries.size;
    },
  };
}

/** Instancia compartida por el proceso. */
export const loginLimiter = createLoginLimiter();
