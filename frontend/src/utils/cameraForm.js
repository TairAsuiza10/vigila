/**
 * Validación y utilidades puras del formulario de cámaras.
 * Los límites coinciden con los del backend para evitar enviar datos inválidos.
 */

export const CAMERA_LIMITS = {
  nameMin: 2,
  nameMax: 120,
  locationMin: 2,
  locationMax: 160,
  descriptionMax: 500,
};

export const CAMERA_STATUS_OPTIONS = [
  { value: 'enabled', label: 'Habilitada' },
  { value: 'disabled', label: 'Deshabilitada' },
];

/**
 * Crea el estado inicial del formulario a partir de una cámara existente.
 *
 * @param {{ name?: string, location?: string, description?: string | null, status?: string } | null} [camera]
 * @returns {{ name: string, location: string, description: string, status: string }}
 */
export function createCameraForm(camera = null) {
  return {
    name: camera?.name ?? '',
    location: camera?.location ?? '',
    description: camera?.description ?? '',
    status: camera?.status === 'enabled' ? 'enabled' : 'disabled',
  };
}

/**
 * Valida el formulario y devuelve los valores normalizados.
 * No accede a la red: es una función pura y comprobable con node:test.
 *
 * @param {{ name?: string, location?: string, description?: string, status?: string }} form
 * @returns {{
 *   values: { name: string, location: string, description: string | null, status: 'enabled' | 'disabled' } | null,
 *   errors: Record<string, string>,
 *   valid: boolean,
 * }}
 */
export function validateCameraForm(form = {}) {
  const errors = {};

  const name = typeof form.name === 'string' ? form.name.trim() : '';
  const location = typeof form.location === 'string' ? form.location.trim() : '';
  const description = typeof form.description === 'string' ? form.description.trim() : '';
  const status = form.status === 'enabled' ? 'enabled' : 'disabled';

  if (name.length === 0) {
    errors.name = 'El nombre es obligatorio.';
  } else if (name.length < CAMERA_LIMITS.nameMin) {
    errors.name = `El nombre debe tener al menos ${CAMERA_LIMITS.nameMin} caracteres.`;
  } else if (name.length > CAMERA_LIMITS.nameMax) {
    errors.name = `El nombre no puede superar los ${CAMERA_LIMITS.nameMax} caracteres.`;
  }

  if (location.length === 0) {
    errors.location = 'La ubicación es obligatoria.';
  } else if (location.length < CAMERA_LIMITS.locationMin) {
    errors.location = `La ubicación debe tener al menos ${CAMERA_LIMITS.locationMin} caracteres.`;
  } else if (location.length > CAMERA_LIMITS.locationMax) {
    errors.location = `La ubicación no puede superar los ${CAMERA_LIMITS.locationMax} caracteres.`;
  }

  if (description.length > CAMERA_LIMITS.descriptionMax) {
    errors.description = `La descripción no puede superar los ${CAMERA_LIMITS.descriptionMax} caracteres.`;
  }

  const valid = Object.keys(errors).length === 0;

  return {
    values: valid
      ? {
          name,
          location,
          description: description.length === 0 ? null : description,
          status,
        }
      : null,
    errors,
    valid,
  };
}

/**
 * Texto del estado administrativo de una cámara.
 *
 * @param {string | null | undefined} status
 * @returns {{ label: string, tone: 'success' | 'neutral' }}
 */
export function describeCameraStatus(status) {
  if (status === 'enabled') {
    return { label: 'Habilitada', tone: 'success' };
  }

  return { label: 'Deshabilitada', tone: 'neutral' };
}
