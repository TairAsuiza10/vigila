/**
 * Etiquetas y comprobaciones de roles compartidas por la interfaz.
 */

export const ROLE_LABELS = {
  admin: 'Administrador',
  operator: 'Operador',
  observer: 'Observador',
};

export const WRITE_ROLES = ['admin', 'operator'];

/**
 * @param {string | null | undefined} role
 * @returns {string}
 */
export function roleLabel(role) {
  return ROLE_LABELS[role] ?? 'Sin rol';
}

/**
 * @param {string | null | undefined} role
 * @returns {boolean}
 */
export function canWrite(role) {
  return WRITE_ROLES.includes(role);
}
