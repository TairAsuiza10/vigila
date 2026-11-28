/**
 * Validación de usuarios y autenticación. Funciones puras y testeables.
 */

export const USER_ROLES = ['admin', 'operator', 'observer'];

export const ROLE_LABELS = {
  admin: 'Administrador',
  operator: 'Operador',
  observer: 'Observador',
};

export const USER_LIMITS = {
  nameMin: 2,
  nameMax: 120,
  emailMax: 254,
  passwordMin: 12,
  passwordMax: 72,
  passwordMaxBytes: 72,
  searchMax: 254,
  listDefault: 25,
  listMax: 100,
  offsetMax: 1_000_000,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

/**
 * Valida una contraseña y devuelve el primer error encontrado.
 *
 * @param {unknown} value
 * @returns {string | null}
 */
export function validatePasswordStrength(value) {
  if (typeof value !== 'string' || value.length < USER_LIMITS.passwordMin) {
    return `La contraseña debe tener al menos ${USER_LIMITS.passwordMin} caracteres.`;
  }

  if (
    value.length > USER_LIMITS.passwordMax ||
    Buffer.byteLength(value, 'utf8') > USER_LIMITS.passwordMaxBytes
  ) {
    return `La contraseña no puede superar los ${USER_LIMITS.passwordMaxBytes} bytes (límite de bcrypt).`;
  }

  if (!/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(value) || !/\d/.test(value)) {
    return 'La contraseña debe incluir al menos una letra y un número.';
  }

  return null;
}

/**
 * @param {unknown} payload
 * @returns {{ value: object | null, errors: Array<{ field: string, message: string }> }}
 */
export function validateUserCreate(payload) {
  if (!isPlainObject(payload)) {
    return { value: null, errors: [{ field: 'body', message: 'El cuerpo debe ser un objeto JSON.' }] };
  }

  const errors = [];
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';

  if (name.length < USER_LIMITS.nameMin || name.length > USER_LIMITS.nameMax) {
    errors.push({
      field: 'name',
      message: `El nombre debe tener entre ${USER_LIMITS.nameMin} y ${USER_LIMITS.nameMax} caracteres.`,
    });
  }

  const email = normalizeEmail(payload.email);

  if (email.length === 0 || email.length > USER_LIMITS.emailMax || !EMAIL_PATTERN.test(email)) {
    errors.push({ field: 'email', message: 'El correo electrónico no es válido.' });
  }

  const passwordError = validatePasswordStrength(payload.password);

  if (passwordError) {
    errors.push({ field: 'password', message: passwordError });
  }

  const role = payload.role ?? 'observer';

  if (!USER_ROLES.includes(role)) {
    errors.push({ field: 'role', message: 'El rol debe ser admin, operator u observer.' });
  }

  const active = payload.active === undefined ? true : payload.active;

  if (typeof active !== 'boolean') {
    errors.push({ field: 'active', message: 'El estado activo debe ser booleano.' });
  }

  return {
    value:
      errors.length === 0
        ? { name, email, password: payload.password, role, active }
        : null,
    errors,
  };
}

/**
 * @param {unknown} payload
 * @returns {{ value: object | null, errors: Array<{ field: string, message: string }> }}
 */
export function validateUserUpdate(payload) {
  if (!isPlainObject(payload)) {
    return { value: null, errors: [{ field: 'body', message: 'El cuerpo debe ser un objeto JSON.' }] };
  }

  const errors = [];
  const value = {};

  if (payload.name !== undefined) {
    const name = typeof payload.name === 'string' ? payload.name.trim() : '';

    if (name.length < USER_LIMITS.nameMin || name.length > USER_LIMITS.nameMax) {
      errors.push({
        field: 'name',
        message: `El nombre debe tener entre ${USER_LIMITS.nameMin} y ${USER_LIMITS.nameMax} caracteres.`,
      });
    } else {
      value.name = name;
    }
  }

  if (payload.email !== undefined) {
    const email = normalizeEmail(payload.email);

    if (email.length === 0 || email.length > USER_LIMITS.emailMax || !EMAIL_PATTERN.test(email)) {
      errors.push({ field: 'email', message: 'El correo electrónico no es válido.' });
    } else {
      value.email = email;
    }
  }

  if (payload.role !== undefined) {
    if (!USER_ROLES.includes(payload.role)) {
      errors.push({ field: 'role', message: 'El rol debe ser admin, operator u observer.' });
    } else {
      value.role = payload.role;
    }
  }

  if (payload.active !== undefined) {
    if (typeof payload.active !== 'boolean') {
      errors.push({ field: 'active', message: 'El estado activo debe ser booleano.' });
    } else {
      value.active = payload.active;
    }
  }

  if (Object.keys(value).length === 0 && errors.length === 0) {
    errors.push({
      field: 'body',
      message: 'Indica al menos un campo para actualizar: nombre, correo, rol o estado.',
    });
  }

  return { value: errors.length === 0 ? value : null, errors };
}

/**
 * @param {unknown} payload
 * @returns {{ value: { password: string } | null, errors: Array<{ field: string, message: string }> }}
 */
export function validatePasswordReset(payload) {
  if (!isPlainObject(payload)) {
    return { value: null, errors: [{ field: 'body', message: 'El cuerpo debe ser un objeto JSON.' }] };
  }

  const message = validatePasswordStrength(payload.password);

  if (message) {
    return { value: null, errors: [{ field: 'password', message }] };
  }

  return { value: { password: payload.password }, errors: [] };
}

/**
 * @param {unknown} payload
 * @returns {{ value: { email: string, password: string } | null, errors: Array<{ field: string, message: string }> }}
 */
export function validateLogin(payload) {
  if (!isPlainObject(payload)) {
    return { value: null, errors: [{ field: 'body', message: 'El cuerpo debe ser un objeto JSON.' }] };
  }

  const errors = [];
  const email = normalizeEmail(payload.email);
  const password = typeof payload.password === 'string' ? payload.password : '';

  if (!EMAIL_PATTERN.test(email) || email.length > USER_LIMITS.emailMax) {
    errors.push({ field: 'email', message: 'El correo electrónico no es válido.' });
  }

  if (password.length === 0) {
    errors.push({ field: 'password', message: 'La contraseña es obligatoria.' });
  } else if (Buffer.byteLength(password, 'utf8') > USER_LIMITS.passwordMaxBytes) {
    errors.push({ field: 'password', message: 'La contraseña no es válida.' });
  }

  return {
    value: errors.length === 0 ? { email, password } : null,
    errors,
  };
}

/**
 * @param {unknown} raw
 * @param {{ min: number, max: number, fallback: number }} options
 * @param {string} field
 * @param {Array<{ field: string, message: string }>} errors
 * @returns {number}
 */
function parseIntegerQuery(raw, { min, max, fallback }, field, errors) {
  if (raw === undefined || raw === null || raw === '') {
    return fallback;
  }

  const text = typeof raw === 'string' ? raw.trim() : String(raw);

  if (!/^\d+$/.test(text)) {
    errors.push({ field, message: `${field} debe ser un número entero.` });
    return fallback;
  }

  const number = Number(text);

  if (number < min || number > max) {
    errors.push({ field, message: `${field} debe estar entre ${min} y ${max}.` });
    return fallback;
  }

  return number;
}

/**
 * @param {Record<string, unknown>} query
 * @returns {{
 *   value: { search: string, role: string | null, active: boolean | null, limit: number, offset: number } | null,
 *   errors: Array<{ field: string, message: string }>,
 * }}
 */
export function parseUserQuery(query = {}) {
  const errors = [];
  const value = {
    search: '',
    role: null,
    active: null,
    limit: USER_LIMITS.listDefault,
    offset: 0,
  };

  if (query.search !== undefined) {
    if (typeof query.search !== 'string') {
      errors.push({ field: 'search', message: 'La búsqueda debe ser texto.' });
    } else {
      const search = query.search.trim();

      if (search.length > USER_LIMITS.searchMax) {
        errors.push({
          field: 'search',
          message: `La búsqueda no puede superar los ${USER_LIMITS.searchMax} caracteres.`,
        });
      } else {
        value.search = search;
      }
    }
  }

  if (query.role !== undefined && query.role !== '') {
    if (!USER_ROLES.includes(query.role)) {
      errors.push({ field: 'role', message: 'El rol debe ser admin, operator u observer.' });
    } else {
      value.role = query.role;
    }
  }

  if (query.active !== undefined && query.active !== '') {
    if (query.active === 'true') {
      value.active = true;
    } else if (query.active === 'false') {
      value.active = false;
    } else {
      errors.push({ field: 'active', message: 'El filtro active debe ser "true" o "false".' });
    }
  }

  value.limit = parseIntegerQuery(
    query.limit,
    { min: 1, max: USER_LIMITS.listMax, fallback: USER_LIMITS.listDefault },
    'limit',
    errors,
  );

  value.offset = parseIntegerQuery(
    query.offset,
    { min: 0, max: USER_LIMITS.offsetMax, fallback: 0 },
    'offset',
    errors,
  );

  return { value: errors.length === 0 ? value : null, errors };
}
