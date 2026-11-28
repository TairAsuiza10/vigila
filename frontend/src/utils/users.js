import { ROLE_LABELS } from './roles.js';

export const USER_ROLE_OPTIONS = [
  { value: 'admin', label: 'Administrador' },
  { value: 'operator', label: 'Operador' },
  { value: 'observer', label: 'Observador' },
];

export const USER_LIMITS = {
  nameMin: 2,
  nameMax: 120,
  emailMax: 254,
  passwordMin: 12,
  passwordMax: 72,
  passwordMaxBytes: 72,
  listPageSize: 25,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * @param {object | null} [user]
 * @returns {{ name: string, email: string, password: string, role: string, active: boolean }}
 */
export function createUserForm(user = null) {
  return {
    name: user?.name ?? '',
    email: user?.email ?? '',
    password: '',
    role: user?.role ?? 'observer',
    active: user?.active ?? true,
  };
}

/**
 * @param {unknown} password
 * @returns {string | null}
 */
export function validatePasswordStrength(password) {
  if (typeof password !== 'string' || password.length < USER_LIMITS.passwordMin) {
    return `La contraseña debe tener al menos ${USER_LIMITS.passwordMin} caracteres.`;
  }

  if (
    password.length > USER_LIMITS.passwordMax ||
    utf8ByteLength(password) > USER_LIMITS.passwordMaxBytes
  ) {
    return `La contraseña no puede superar los ${USER_LIMITS.passwordMaxBytes} bytes (límite de bcrypt).`;
  }

  if (!/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/.test(password) || !/\d/.test(password)) {
    return 'La contraseña debe incluir al menos una letra y un número.';
  }

  return null;
}

/**
 * Longitud en bytes UTF-8, equivalente a la que usa bcrypt.
 *
 * @param {string} value
 * @returns {number}
 */
export function utf8ByteLength(value) {
  return new TextEncoder().encode(value).length;
}

/**
 * @param {ReturnType<typeof createUserForm>} form
 * @param {{ requirePassword?: boolean }} [options]
 * @returns {{ values: object | null, errors: Record<string, string>, valid: boolean }}
 */
export function validateUserForm(form, { requirePassword = false } = {}) {
  const errors = {};
  const name = typeof form.name === 'string' ? form.name.trim() : '';
  const email = typeof form.email === 'string' ? form.email.trim().toLowerCase() : '';

  if (name.length < USER_LIMITS.nameMin) {
    errors.name = `El nombre debe tener al menos ${USER_LIMITS.nameMin} caracteres.`;
  } else if (name.length > USER_LIMITS.nameMax) {
    errors.name = `El nombre no puede superar los ${USER_LIMITS.nameMax} caracteres.`;
  }

  if (!EMAIL_PATTERN.test(email) || email.length > USER_LIMITS.emailMax) {
    errors.email = 'El correo electrónico no es válido.';
  }

  if (requirePassword) {
    const passwordError = validatePasswordStrength(form.password);

    if (passwordError) {
      errors.password = passwordError;
    }
  }

  if (!USER_ROLE_OPTIONS.some((option) => option.value === form.role)) {
    errors.role = 'Selecciona un rol válido.';
  }

  const valid = Object.keys(errors).length === 0;

  return {
    values: valid
      ? {
          name,
          email,
          role: form.role,
          active: Boolean(form.active),
          ...(requirePassword ? { password: form.password } : {}),
        }
      : null,
    errors,
    valid,
  };
}

/**
 * @param {string | null | undefined} role
 * @returns {string}
 */
export function userRoleLabel(role) {
  return ROLE_LABELS[role] ?? 'Sin rol';
}

/**
 * @param {boolean | null | undefined} active
 * @returns {{ label: string, tone: 'success' | 'neutral' }}
 */
export function describeUserStatus(active) {
  return active
    ? { label: 'Activa', tone: 'success' }
    : { label: 'Desactivada', tone: 'neutral' };
}
