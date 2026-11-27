import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import Modal from '../ui/Modal.jsx';

/**
 * Confirmación de una acción destructiva. La eliminación solo se ejecuta
 * cuando el usuario confirma explícitamente.
 *
 * @param {{
 *   title: string,
 *   message: import('react').ReactNode,
 *   confirmLabel: string,
 *   onCancel: () => void,
 *   onConfirm: () => Promise<void>,
 * }} props
 */
export default function ConfirmDialog({ title, message, confirmLabel, onCancel, onConfirm }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  async function handleConfirm() {
    setSubmitting(true);
    setError(null);

    try {
      await onConfirm();
    } catch (requestError) {
      setError(requestError.message ?? 'No se pudo completar la operación.');
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title={title}
      onClose={submitting ? () => {} : onCancel}
      footer={
        <>
          <button type="button" className="button" onClick={onCancel} disabled={submitting}>
            Cancelar
          </button>
          <button
            type="button"
            className="button button--danger"
            onClick={handleConfirm}
            disabled={submitting}
          >
            <Trash2 size={15} aria-hidden="true" />
            {submitting ? 'Eliminando…' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="modal__message">{message}</div>

      {error ? (
        <p className="inline-alert inline-alert--danger" role="alert">
          {error}
        </p>
      ) : null}
    </Modal>
  );
}
