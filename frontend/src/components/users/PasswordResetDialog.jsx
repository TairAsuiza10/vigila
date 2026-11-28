import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { USER_LIMITS, validatePasswordStrength } from '../../utils/users.js';
import Modal from '../ui/Modal.jsx';

/**
 * Restablecimiento administrativo de contraseña.
 *
 * @param {{
 *   user: object,
 *   onClose: () => void,
 *   onSubmit: (password: string) => Promise<void>,
 * }} props
 */
export default function PasswordResetDialog({ user, onClose, onSubmit }) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = {};
    const strengthError = validatePasswordStrength(password);

    if (strengthError) {
      nextErrors.password = strengthError;
    }

    if (password !== confirmation) {
      nextErrors.confirmation = 'Las contraseñas no coinciden.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setServerError(null);

    try {
      await onSubmit(password);
    } catch (error) {
      setServerError(error.message ?? 'No se pudo restablecer la contraseña.');
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Restablecer contraseña"
      description={`Se revocarán todas las sesiones de ${user.name}. La contraseña no se mostrará después.`}
      onClose={submitting ? () => {} : onClose}
      footer={
        <>
          <button type="button" className="button" onClick={onClose} disabled={submitting}>
            Cancelar
          </button>
          <button
            type="submit"
            form="password-reset-form"
            className="button button--primary"
            disabled={submitting}
          >
            <KeyRound size={15} aria-hidden="true" />
            {submitting ? 'Guardando…' : 'Restablecer'}
          </button>
        </>
      }
    >
      <form id="password-reset-form" className="form" onSubmit={handleSubmit} noValidate>
        {serverError ? (
          <p className="inline-alert inline-alert--danger" role="alert">
            {serverError}
          </p>
        ) : null}

        <div className="field">
          <label className="field__label" htmlFor="reset-password">
            Nueva contraseña
          </label>
          <input
            id="reset-password"
            className="input"
            type="password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setErrors((previous) => ({ ...previous, password: undefined }));
            }}
            disabled={submitting}
            autoComplete="new-password"
            maxLength={USER_LIMITS.passwordMax}
            required
          />
          <p className="field__hint">
            Mínimo {USER_LIMITS.passwordMin} caracteres y máximo {USER_LIMITS.passwordMaxBytes}{' '}
            bytes, con al menos una letra y un número.
          </p>
          {errors.password ? <p className="field__error">{errors.password}</p> : null}
        </div>

        <div className="field">
          <label className="field__label" htmlFor="reset-password-confirmation">
            Repite la contraseña
          </label>
          <input
            id="reset-password-confirmation"
            className="input"
            type="password"
            value={confirmation}
            onChange={(event) => {
              setConfirmation(event.target.value);
              setErrors((previous) => ({ ...previous, confirmation: undefined }));
            }}
            disabled={submitting}
            autoComplete="new-password"
            required
          />
          {errors.confirmation ? (
            <p className="field__error">{errors.confirmation}</p>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}
