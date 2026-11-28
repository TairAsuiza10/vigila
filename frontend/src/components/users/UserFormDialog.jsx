import { useState } from 'react';
import { Save } from 'lucide-react';
import {
  USER_LIMITS,
  USER_ROLE_OPTIONS,
  createUserForm,
  validateUserForm,
} from '../../utils/users.js';
import Modal from '../ui/Modal.jsx';

/**
 * Formulario de creación y edición de usuarios.
 *
 * @param {{
 *   user: object | null,
 *   onClose: () => void,
 *   onSubmit: (values: object) => Promise<void>,
 * }} props
 */
export default function UserFormDialog({ user, onClose, onSubmit }) {
  const isEditing = Boolean(user);
  const [form, setForm] = useState(() => createUserForm(user));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function handleChange(target) {
    const { name, value, type, checked } = target;
    setForm((previous) => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
    }));
    setErrors((previous) => {
      const next = { ...previous };
      delete next[name];
      return next;
    });
  }

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault();
    const validation = validateUserForm(form, { requirePassword: !isEditing });

    if (!validation.valid) {
      setErrors(validation.errors);
      setServerError(null);
      return;
    }

    setSubmitting(true);
    setServerError(null);

    try {
      await onSubmit(validation.values);
    } catch (error) {
      const fieldErrors = {};

      for (const detail of error.details ?? []) {
        if (detail?.field && detail?.message) {
          fieldErrors[detail.field] = detail.message;
        }
      }

      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      } else {
        setServerError(error.message ?? 'No se pudo guardar el usuario.');
      }

      setSubmitting(false);
    }
  }

  return (
    <Modal
      title={isEditing ? 'Editar usuario' : 'Nuevo usuario'}
      description={
        isEditing
          ? 'Actualiza los datos y el rol. Si desactivas la cuenta se revocan sus sesiones.'
          : 'Crea una cuenta con una contraseña temporal segura. No hay contraseñas predeterminadas.'
      }
      onClose={submitting ? () => {} : onClose}
      footer={
        <>
          <button type="button" className="button" onClick={onClose} disabled={submitting}>
            Cancelar
          </button>
          <button
            type="submit"
            form="user-form"
            className="button button--primary"
            disabled={submitting}
          >
            <Save size={15} aria-hidden="true" />
            {submitting ? 'Guardando…' : isEditing ? 'Guardar cambios' : 'Crear usuario'}
          </button>
        </>
      }
    >
      <form id="user-form" className="form" onSubmit={handleSubmit} noValidate>
        {serverError ? (
          <p className="inline-alert inline-alert--danger" role="alert">
            {serverError}
          </p>
        ) : null}

        <div className="field">
          <label className="field__label" htmlFor="user-name">
            Nombre completo <span className="field__required">*</span>
          </label>
          <input
            id="user-name"
            className="input"
            name="name"
            type="text"
            value={form.name}
            maxLength={USER_LIMITS.nameMax}
            onChange={(event) => handleChange(event.target)}
            disabled={submitting}
            required
            aria-invalid={errors.name ? 'true' : undefined}
          />
          {errors.name ? <p className="field__error">{errors.name}</p> : null}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="user-email">
            Correo electrónico <span className="field__required">*</span>
          </label>
          <input
            id="user-email"
            className="input"
            name="email"
            type="email"
            value={form.email}
            maxLength={USER_LIMITS.emailMax}
            onChange={(event) => handleChange(event.target)}
            disabled={submitting}
            required
            autoComplete="off"
            aria-invalid={errors.email ? 'true' : undefined}
          />
          {errors.email ? <p className="field__error">{errors.email}</p> : null}
        </div>

        {!isEditing ? (
          <div className="field">
            <label className="field__label" htmlFor="user-password">
              Contraseña temporal <span className="field__required">*</span>
            </label>
            <input
              id="user-password"
              className="input"
              name="password"
              type="password"
              value={form.password}
              onChange={(event) => handleChange(event.target)}
              disabled={submitting}
              required
              maxLength={USER_LIMITS.passwordMax}
              autoComplete="new-password"
              aria-invalid={errors.password ? 'true' : undefined}
            />
            <p className="field__hint">
              Mínimo {USER_LIMITS.passwordMin} caracteres y máximo {USER_LIMITS.passwordMaxBytes}{' '}
              bytes, con al menos una letra y un número.
            </p>
            {errors.password ? <p className="field__error">{errors.password}</p> : null}
          </div>
        ) : null}

        <div className="field">
          <label className="field__label" htmlFor="user-role">
            Rol
          </label>
          <select
            id="user-role"
            className="input select"
            name="role"
            value={form.role}
            onChange={(event) => handleChange(event.target)}
            disabled={submitting}
          >
            {USER_ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <label className="checkbox-field">
          <input
            type="checkbox"
            name="active"
            checked={form.active}
            onChange={(event) => handleChange(event.target)}
            disabled={submitting}
          />
          <span>Cuenta activa</span>
        </label>
      </form>
    </Modal>
  );
}
