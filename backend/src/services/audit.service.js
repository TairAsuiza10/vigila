import { insertAudit } from '../repositories/audit.repository.js';

/**
 * Registra una acción de auditoría sin interrumpir la operación principal.
 * Nunca se pasan contraseñas, tokens ni cuerpos completos en details.
 *
 * @param {import('pg').Pool} pool
 * @param {{
 *   user?: { id?: string | null, email?: string | null, role?: string | null } | null,
 *   action: string,
 *   resourceType: string,
 *   resourceId?: string | null,
 *   details?: string | null,
 * }} entry
 * @returns {Promise<void>}
 */
export async function recordAudit(pool, entry) {
  try {
    await insertAudit(pool, {
      userId: entry.user?.id ?? null,
      actorEmail: entry.user?.email ?? null,
      actorRole: entry.user?.role ?? null,
      action: entry.action,
      resourceType: entry.resourceType,
      resourceId: entry.resourceId ?? null,
      details: entry.details ?? null,
    });
  } catch (error) {
    console.error(
      '[VIGILA] No se pudo registrar la auditoría:',
      error?.code ?? error?.message ?? 'sin detalle',
    );
  }
}

/**
 * Describe de forma segura un cambio de usuario para la auditoría.
 *
 * @param {object} changes
 * @returns {string}
 */
export function describeUserChanges(changes) {
  const parts = [];

  if (changes.role !== undefined) {
    parts.push(`rol=${changes.role}`);
  }

  if (changes.active !== undefined) {
    parts.push(`activo=${Boolean(changes.active)}`);
  }

  if (changes.name !== undefined) {
    parts.push('nombre actualizado');
  }

  if (changes.email !== undefined) {
    parts.push('correo actualizado');
  }

  return parts.join(', ') || 'sin cambios';
}
